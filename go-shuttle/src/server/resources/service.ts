import { and, eq, ne } from 'drizzle-orm';
import { z } from 'zod';
import { berlinParts, berlinToUtc } from '@/shared/time';
import type { Field, RefOptions, ResourceMeta, ResourceRow } from '@/shared/resource';
import { audit, changes } from '../audit';
import { can, type Role } from '../auth/permissions';
import { createUser, issueAuthToken, localePrefix, normalizeEmail } from '../auth/service';
import { revokeAllSessions } from '../auth/session';
import type { Actor } from '../booking/context';
import { updateCompanyByStaff } from '../business/service';
import { getDb } from '../db';
import { companies, drivers, users, vehicleClasses, vehicles } from '../db/schema';
import { env } from '../env';
import { ApiError, badRequest, conflict, forbidden, notFound } from '../http/errors';
import { enqueueNotification } from '../notifications/outbox';
import { invalidate } from '../redis';
import { decrypt, encrypt, randomToken } from '../security/crypto';
import { fleetPhotoUrl } from '../content/media';
import { resources, type Resource } from './registry';

export function resourceFor(name: string, role: Role, mode: 'read' | 'write'): Resource {
  const resource = Object.hasOwn(resources, name) ? resources[name]! : null;
  if (!resource) throw notFound();
  if (!can(role, mode === 'read' ? resource.read : resource.write)) throw forbidden();
  return resource;
}

export const resourceMeta = (name: string, role: Role): ResourceMeta => {
  const r = resourceFor(name, role, 'read');
  const writable = can(role, r.write);
  return { name, fields: r.fields, canCreate: writable && r.canCreate !== false, canDelete: writable && r.canDelete !== false, canEdit: writable, documents: r.documents, photo: r.photo };
};

/** Zod schema derived from the field list. Empty input means "no value". */
function schemaFor(resource: Resource, mode: 'create' | 'update') {
  const shape: Record<string, z.ZodType> = {};
  for (const f of resource.fields) {
    if (f.readonly || (mode === 'update' && f.createOnly)) continue;
    let s: z.ZodType;
    switch (f.type) {
      case 'int':
      case 'money':
        s = z.number().int().min(f.min ?? -2_000_000_000).max(f.max ?? 2_000_000_000);
        break;
      case 'decimal':
        s = z.number().min(f.min ?? -1e9).max(f.max ?? 1e9);
        break;
      case 'boolean':
        s = z.boolean();
        break;
      case 'date':
        s = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
        break;
      case 'datetime':
        s = z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/);
        break;
      case 'select':
        s = z.enum(f.options as [string, ...string[]]);
        break;
      case 'ref':
        s = z.uuid();
        break;
      case 'email':
        s = z.email().max(200);
        break;
      case 'localized':
        s = z.object({ de: z.string().trim().min(1).max(500), en: z.string().trim().min(1).max(500) });
        break;
      default:
        s = z.string().trim().min(f.required ? 1 : 0).max(f.type === 'textarea' ? 2000 : 200);
    }
    shape[f.name] = f.required && mode === 'create' ? s : f.required ? s.optional() : f.type === 'boolean' ? s.optional() : s.nullable().optional();
  }
  return z.object(shape);
}

/** Converts validated input into column values. */
function toColumns(resource: Resource, data: Record<string, unknown>) {
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(data)) {
    if (value === undefined) continue;
    const field = resource.fields.find((f) => f.name === key)!;
    if (field.type === 'datetime') out[key] = value ? berlinToUtc(value as string) : null;
    else if (field.type === 'secret') {
      // An empty secret keeps the stored value; secrets are never sent to the browser.
      if (value) out[key] = encrypt(value as string);
    } else out[key] = value === '' ? null : value;
  }
  return out;
}

function present(resource: Resource, row: Record<string, unknown>): ResourceRow {
  const out: Record<string, unknown> = { id: String(row.id ?? row.day) };
  for (const f of resource.fields) {
    const value = row[f.name];
    if (f.type === 'secret') {
      let hint = '';
      try {
        if (value) hint = `•••• ${decrypt(value as string).slice(-3)}`;
      } catch {
        hint = '••••';
      }
      out[f.name] = hint;
    } else if (f.type === 'datetime') {
      if (!value) out[f.name] = null;
      else {
        const p = berlinParts(value as Date);
        out[f.name] = `${p.isoDate}T${p.time}`;
      }
    } else out[f.name] = value ?? null;
  }
  if (resource.photo) out.photoUrl = fleetPhotoUrl(row as { id: string; code: string; imageKey: string | null });
  return out as ResourceRow;
}

const CODE_ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
const randomCode = () => {
  const chars = [...randomToken(16)].map((c) => CODE_ALPHABET[c.charCodeAt(0) % CODE_ALPHABET.length]).join('');
  return `GS-${chars.slice(0, 4)}-${chars.slice(4, 8)}`;
};

/** Vouchers carry a credit; other codes a percentage or amount. Codes are stored in capitals. */
function prepareCode(data: Record<string, unknown>, mode: 'create' | 'update', before: Record<string, unknown> | null) {
  if (typeof data.code === 'string') data.code = data.code.trim().toUpperCase();
  const kind = (data.kind ?? before?.kind) as string;
  if (mode === 'create') {
    if (!data.code) data.code = randomCode();
    if (kind === 'voucher') {
      const credit = Number(data.balanceCents ?? data.value ?? 0);
      if (!(credit > 0)) throw badRequest('voucher_credit_required');
      data.balanceCents = credit;
      data.value = credit;
    } else {
      if (!(Number(data.value) > 0)) throw badRequest('invalid_request');
      data.balanceCents = null;
    }
  }
  if (kind === 'percent' && data.value != null && Number(data.value) > 100) throw badRequest('invalid_request');
}

export async function listResource(name: string, role: Role): Promise<ResourceRow[]> {
  const resource = resourceFor(name, role, 'read');
  const db = getDb();
  if (name === 'drivers') {
    const rows = await db.select({ d: drivers, firstName: users.firstName, lastName: users.lastName, email: users.email, phone: users.phone }).from(drivers).innerJoin(users, eq(users.id, drivers.userId)).orderBy(users.lastName);
    return rows.map(({ d, ...u }) => present(resource, { ...d, ...u }));
  }
  const rows = (await db
    .select()
    .from(resource.table as typeof vehicles)
    .where(resource.where)
    .orderBy(resource.orderBy)
    .limit(1000)) as Record<string, unknown>[];
  return rows.map((r) => present(resource, r));
}

export async function refOptions(fields: Field[]): Promise<RefOptions> {
  const needed = new Set(fields.map((f) => f.ref).filter(Boolean));
  const db = getDb();
  const out: RefOptions = {};
  if (needed.has('vehicleClasses')) out.vehicleClasses = (await db.select().from(vehicleClasses).orderBy(vehicleClasses.sortOrder)).map((c) => ({ value: c.id, label: c.name.de }));
  if (needed.has('vehicles')) out.vehicles = (await db.select().from(vehicles).orderBy(vehicles.plate)).map((v) => ({ value: v.id, label: `${v.plate} · ${v.model}` }));
  if (needed.has('drivers')) out.drivers = (await db.select({ id: drivers.id, first: users.firstName, last: users.lastName }).from(drivers).innerJoin(users, eq(users.id, drivers.userId)).orderBy(users.lastName)).map((d) => ({ value: d.id, label: `${d.first} ${d.last}` }));
  if (needed.has('companies')) out.companies = (await db.select().from(companies).orderBy(companies.name)).map((c) => ({ value: c.id, label: c.name }));
  return out;
}

/** Maps constraint violations to readable errors. */
function translate(error: unknown): never {
  const code = (error as { cause?: { code?: string }; code?: string }).cause?.code ?? (error as { code?: string }).code;
  if (code === '23505') throw conflict('duplicate');
  if (code === '23503') throw conflict('in_use');
  throw error;
}

async function invite(email: string, userId: string, firstName: string) {
  const token = await issueAuthToken(userId, 'invite', 24 * 7);
  await enqueueNotification({ template: 'invite', to: email, locale: 'de', data: { name: firstName, url: `${env().APP_URL}${localePrefix('de')}/auth/reset?token=${token}` } });
}

const assertOrder = (data: Record<string, unknown>) => {
  if (data.startsAt instanceof Date && data.endsAt instanceof Date && data.endsAt <= data.startsAt) throw badRequest('invalid_period');
};

export async function createResource(name: string, body: unknown, actor: Actor) {
  const resource = resourceFor(name, actor.role as Role, 'write');
  if (resource.canCreate === false) throw forbidden();
  const data = toColumns(resource, schemaFor(resource, 'create').parse(body));
  assertOrder(data);
  if (name === 'discountCodes') prepareCode(data, 'create', null);
  const db = getDb();
  try {
    let id: string;
    if (name === 'drivers' || name === 'staff') {
      const { firstName, lastName, email, phone, ...rest } = data as { firstName: string; lastName: string; email: string; phone?: string; role?: 'admin' | 'dispatcher' } & Record<string, unknown>;
      const result = await db.transaction(async (tx) => {
        const user = await createUser({ email, firstName, lastName, phone, role: name === 'drivers' ? 'driver' : (rest.role ?? 'dispatcher') }, tx);
        if (name === 'staff') return { id: user.id, userId: user.id };
        const [driver] = await tx.insert(drivers).values({ ...(rest as Partial<typeof drivers.$inferInsert>), userId: user.id }).returning();
        return { id: driver!.id, userId: user.id };
      });
      await invite(normalizeEmail(email), result.userId, firstName);
      id = result.id;
    } else {
      const [row] = (await db.insert(resource.table as typeof vehicles).values(data as typeof vehicles.$inferInsert).returning()) as Record<string, unknown>[];
      id = String(row!.id ?? row!.day);
    }
    await audit({ actorUserId: actor.userId, action: `${name}.created`, entity: name, entityId: id, data, ip: actor.ip });
    await invalidate('vehicle-classes');
    return { id };
  } catch (error) {
    if (error instanceof ApiError) throw error;
    return translate(error);
  }
}

/** The stored row before a change, for the change log. */
async function currentValues(name: string, resource: Resource, id: string): Promise<Record<string, unknown> | null> {
  const db = getDb();
  if (name === 'drivers') {
    const [row] = await db.select({ d: drivers, firstName: users.firstName, lastName: users.lastName, phone: users.phone }).from(drivers).innerJoin(users, eq(users.id, drivers.userId)).where(eq(drivers.id, id));
    return row ? { ...row.d, firstName: row.firstName, lastName: row.lastName, phone: row.phone } : null;
  }
  const [row] = (await db.select().from(resource.table as typeof vehicles).where(eq(resource.id, id))) as Record<string, unknown>[];
  return row ?? null;
}

export async function updateResource(name: string, id: string, body: unknown, actor: Actor) {
  const resource = resourceFor(name, actor.role as Role, 'write');
  const data = toColumns(resource, schemaFor(resource, 'update').parse(body));
  assertOrder(data);
  if (name !== 'holidays' && !/^[0-9a-f-]{36}$/i.test(id)) throw notFound();
  const db = getDb();
  const before = await currentValues(name, resource, id);
  if (name === 'discountCodes') prepareCode(data, 'update', before);
  try {
    if (name === 'companies') {
      await updateCompanyByStaff(id, data as Partial<typeof companies.$inferInsert>, actor);
    } else if (name === 'drivers') {
      const { firstName, lastName, phone, ...rest } = data as { firstName?: string; lastName?: string; phone?: string | null } & Record<string, unknown>;
      const [driver] = await db.select().from(drivers).where(eq(drivers.id, id));
      if (!driver) throw notFound();
      if (firstName !== undefined || lastName !== undefined || phone !== undefined) await db.update(users).set({ firstName, lastName, phone }).where(eq(users.id, driver.userId));
      if (Object.keys(rest).length) await db.update(drivers).set(rest).where(eq(drivers.id, id));
      if (rest.status === 'inactive') await revokeAllSessions(driver.userId);
    } else {
      if (name === 'staff') {
        const demoted = data.active === false || data.role === 'dispatcher';
        if (demoted && id === actor.userId) throw conflict('last_owner');
        if (demoted) {
          const admins = await db.select({ id: users.id }).from(users).where(and(eq(users.role, 'admin'), eq(users.active, true), ne(users.id, id)));
          if (!admins.length) throw conflict('last_owner');
        }
      }
      const [row] = (await db.update(resource.table as typeof vehicles).set(data as Partial<typeof vehicles.$inferInsert>).where(eq(resource.id, id)).returning()) as unknown[];
      if (!row) throw notFound();
      if (name === 'staff' && (data.active === false || data.role)) await revokeAllSessions(id);
    }
    await audit({ actorUserId: actor.userId, action: `${name}.updated`, entity: name, entityId: id, data: { changes: changes(before, data) }, ip: actor.ip });
    await invalidate('vehicle-classes');
  } catch (error) {
    if (error instanceof ApiError) throw error;
    translate(error);
  }
}

export async function deleteResource(name: string, id: string, actor: Actor) {
  const resource = resourceFor(name, actor.role as Role, 'write');
  if (resource.canDelete === false) throw forbidden();
  if (name !== 'holidays' && !/^[0-9a-f-]{36}$/i.test(id)) throw notFound();
  try {
    const rows = (await getDb().delete(resource.table as typeof vehicles).where(eq(resource.id, id)).returning()) as unknown[];
    if (!rows.length) throw notFound();
  } catch (error) {
    if (error instanceof ApiError) throw error;
    translate(error);
  }
  await audit({ actorUserId: actor.userId, action: `${name}.deleted`, entity: name, entityId: id, ip: actor.ip });
}

/** Staff support: a locked-out colleague can re-enrol their second factor. */
export async function resetTwoFactor(userId: string, actor: Actor) {
  const [row] = await getDb().update(users).set({ totpEnabledAt: null, totpSecretEnc: null, totpLastStep: null, recoveryCodeHashes: [] }).where(eq(users.id, userId)).returning();
  if (!row) throw notFound();
  await revokeAllSessions(userId);
  await audit({ actorUserId: actor.userId, action: 'staff.2fa_reset', entity: 'user', entityId: userId, ip: actor.ip });
}

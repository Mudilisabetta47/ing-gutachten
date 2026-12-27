import { and, desc, eq, gte, lt, sql } from 'drizzle-orm';
import { audit } from '../audit';
import { companyCan, type CompanyPermission, type CompanyRole } from '../auth/permissions';
import { createUser, findUserByEmail, issueAuthToken, localePrefix, normalizeEmail } from '../auth/service';
import type { Session } from '../auth/session';
import type { Actor } from '../booking/context';
import { getProviderSettings, isPlaceholder } from '../content/queries';
import { getDb } from '../db';
import { apiKeys, bookings, companies, companyMembers, costCenters, users } from '../db/schema';
import { env } from '../env';
import { badRequest, conflict, forbidden, notFound } from '../http/errors';
import { enqueueNotification } from '../notifications/outbox';
import { randomToken, sha256 } from '../security/crypto';

/** Returns the caller's company context and checks the company-level permission. */
export function requireCompany(session: Session, permission?: CompanyPermission) {
  const company = session.user.company;
  if (!company) throw forbidden();
  if (company.status !== 'active') throw forbidden('company_inactive');
  if (permission && !companyCan(company.role, permission)) throw forbidden();
  return company;
}

export async function registerCompany(input: {
  companyName: string;
  type: 'company' | 'hotel' | 'organizer' | 'agency';
  vatId?: string;
  street: string;
  zip: string;
  city: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  password: string;
  locale: string;
}) {
  const user = await getDb().transaction(async (tx) => {
    const created = await createUser({ ...input, role: 'business' }, tx);
    const [company] = await tx
      .insert(companies)
      .values({ name: input.companyName, type: input.type, vatId: input.vatId || null, billingEmail: normalizeEmail(input.email), phone: input.phone, address: { street: input.street, zip: input.zip, city: input.city, country: 'DE' } })
      .returning();
    await tx.insert(companyMembers).values({ companyId: company!.id, userId: created.id, role: 'owner' });
    const token = await issueAuthToken(created.id, 'verify_email', 48, tx);
    await enqueueNotification({ template: 'verify_email', to: created.email, locale: created.locale, data: { name: created.firstName, url: `${env().APP_URL}${localePrefix(created.locale)}/auth/verify?token=${token}` } }, tx);
    const provider = await getProviderSettings();
    if (!isPlaceholder(provider.email)) {
      await enqueueNotification({ template: 'staff_alert', to: provider.email, locale: 'de', data: { title: `Neues Firmenkonto: ${company!.name}`, body: 'Bitte prüfen und freischalten.', url: `${env().APP_URL}/ops/companies` } }, tx);
    }
    await audit({ actorUserId: created.id, action: 'company.registered', entity: 'company', entityId: company!.id }, tx);
    return created;
  });
  return user;
}

/** Staff sets status and terms. Activating sends the welcome mail once. */
export async function updateCompanyByStaff(companyId: string, patch: Partial<typeof companies.$inferInsert>, actor: Actor) {
  const db = getDb();
  const [before] = await db.select().from(companies).where(eq(companies.id, companyId));
  if (!before) throw notFound();
  const [after] = await db.update(companies).set(patch).where(eq(companies.id, companyId)).returning();
  if (before.status !== 'active' && after!.status === 'active') {
    const [owner] = await db
      .select({ name: users.firstName, email: users.email, locale: users.locale })
      .from(companyMembers)
      .innerJoin(users, eq(users.id, companyMembers.userId))
      .where(and(eq(companyMembers.companyId, companyId), eq(companyMembers.role, 'owner')));
    if (owner) await enqueueNotification({ template: 'company_approved', to: owner.email, locale: owner.locale, data: { name: owner.name, company: after!.name, url: `${env().APP_URL}${localePrefix(owner.locale)}/business` } });
  }
  await audit({ actorUserId: actor.userId, action: 'company.updated', entity: 'company', entityId: companyId, data: patch as Record<string, unknown>, ip: actor.ip });
  return after!;
}

export async function listMembers(companyId: string) {
  return getDb()
    .select({ userId: users.id, email: users.email, firstName: users.firstName, lastName: users.lastName, role: companyMembers.role, requiresApproval: companyMembers.requiresApproval, active: companyMembers.active, costCenterId: companyMembers.costCenterId, activated: sql<boolean>`${users.passwordHash} is not null` })
    .from(companyMembers)
    .innerJoin(users, eq(users.id, companyMembers.userId))
    .where(eq(companyMembers.companyId, companyId))
    .orderBy(users.lastName);
}

async function assertCostCenter(companyId: string, costCenterId: string | null | undefined) {
  if (!costCenterId) return;
  const [row] = await getDb().select().from(costCenters).where(and(eq(costCenters.id, costCenterId), eq(costCenters.companyId, companyId)));
  if (!row) throw badRequest('invalid_request');
}

export async function inviteMember(
  companyId: string,
  input: { email: string; firstName: string; lastName: string; role: CompanyRole; costCenterId?: string | null; requiresApproval?: boolean; locale: string },
  actor: Actor,
) {
  if (await findUserByEmail(input.email)) throw conflict('email_taken');
  await assertCostCenter(companyId, input.costCenterId);
  await getDb().transaction(async (tx) => {
    const user = await createUser({ email: input.email, firstName: input.firstName, lastName: input.lastName, role: 'business', locale: input.locale }, tx);
    await tx.insert(companyMembers).values({ companyId, userId: user.id, role: input.role, costCenterId: input.costCenterId ?? null, requiresApproval: input.requiresApproval ?? input.role === 'traveller' });
    const token = await issueAuthToken(user.id, 'invite', 24 * 7, tx);
    const [company] = await tx.select().from(companies).where(eq(companies.id, companyId));
    await enqueueNotification({ template: 'invite', to: user.email, locale: user.locale, data: { name: user.firstName, company: company!.name, url: `${env().APP_URL}${localePrefix(user.locale)}/auth/reset?token=${token}` } }, tx);
    await audit({ actorUserId: actor.userId, action: 'company.member_invited', entity: 'company', entityId: companyId, data: { email: user.email, role: input.role }, ip: actor.ip }, tx);
  });
}

export async function updateMember(companyId: string, userId: string, patch: { role?: CompanyRole; active?: boolean; requiresApproval?: boolean; costCenterId?: string | null }, actor: Actor) {
  if (userId === actor.userId && (patch.role && patch.role !== 'owner' || patch.active === false)) throw conflict('last_owner');
  await assertCostCenter(companyId, patch.costCenterId);
  const [row] = await getDb().update(companyMembers).set(patch).where(and(eq(companyMembers.companyId, companyId), eq(companyMembers.userId, userId))).returning();
  if (!row) throw notFound();
  await audit({ actorUserId: actor.userId, action: 'company.member_updated', entity: 'company', entityId: companyId, data: { userId, ...patch }, ip: actor.ip });
}

/* ───────────── API keys ───────────── */

export async function createApiKey(companyId: string, name: string, actor: Actor) {
  const secret = `gs_live_${randomToken(30)}`;
  const [row] = await getDb().insert(apiKeys).values({ companyId, name, prefix: secret.slice(0, 14), keyHash: sha256(secret), createdByUserId: actor.userId }).returning();
  await audit({ actorUserId: actor.userId, action: 'apikey.created', entity: 'company', entityId: companyId, data: { name }, ip: actor.ip });
  return { id: row!.id, secret };
}

export async function revokeApiKey(companyId: string, id: string, actor: Actor) {
  const [row] = await getDb().update(apiKeys).set({ revokedAt: new Date() }).where(and(eq(apiKeys.id, id), eq(apiKeys.companyId, companyId))).returning();
  if (!row) throw notFound();
  await audit({ actorUserId: actor.userId, action: 'apikey.revoked', entity: 'company', entityId: companyId, data: { name: row.name }, ip: actor.ip });
}

export const listApiKeys = (companyId: string) =>
  getDb().select({ id: apiKeys.id, name: apiKeys.name, prefix: apiKeys.prefix, createdAt: apiKeys.createdAt, lastUsedAt: apiKeys.lastUsedAt, revokedAt: apiKeys.revokedAt }).from(apiKeys).where(eq(apiKeys.companyId, companyId)).orderBy(desc(apiKeys.createdAt));

/** Resolves a bearer key to an acting company identity (role: booker). */
export async function authenticateApiKey(header: string | null, ip?: string): Promise<Actor | null> {
  const secret = header?.startsWith('Bearer ') ? header.slice(7).trim() : null;
  if (!secret?.startsWith('gs_live_')) return null;
  const db = getDb();
  const [row] = await db
    .select({ key: apiKeys, company: companies })
    .from(apiKeys)
    .innerJoin(companies, eq(companies.id, apiKeys.companyId))
    .where(eq(apiKeys.keyHash, sha256(secret)));
  if (!row || row.key.revokedAt || row.company.status !== 'active') return null;
  await db.update(apiKeys).set({ lastUsedAt: new Date() }).where(eq(apiKeys.id, row.key.id));
  return { userId: row.key.createdByUserId, role: 'business', ip, company: { id: row.company.id, role: 'booker', status: 'active', requiresApproval: false, costCenterId: null } };
}

export async function companyBookings(companyId: string, opts: { from?: Date; to?: Date; onlyUserId?: string | null; limit?: number } = {}) {
  return getDb()
    .select({ booking: bookings, costCenter: costCenters.code })
    .from(bookings)
    .leftJoin(costCenters, eq(costCenters.id, bookings.costCenterId))
    .where(
      and(
        eq(bookings.companyId, companyId),
        opts.from ? gte(bookings.pickupAt, opts.from) : undefined,
        opts.to ? lt(bookings.pickupAt, opts.to) : undefined,
        opts.onlyUserId ? eq(bookings.userId, opts.onlyUserId) : undefined,
      ),
    )
    .orderBy(desc(bookings.pickupAt))
    .limit(opts.limit ?? 500);
}

import { and, eq } from 'drizzle-orm';
import { z } from 'zod';
import { requireCompany } from '@/server/business/service';
import { getDb } from '@/server/db';
import { costCenters, passengers } from '@/server/db/schema';
import { conflict } from '@/server/http/errors';
import { route } from '@/server/http/route';

const body = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('passenger'), firstName: z.string().trim().min(1).max(80), lastName: z.string().trim().min(1).max(80), email: z.union([z.email(), z.literal('')]).default(''), phone: z.string().trim().max(40).default('') }),
  z.object({ kind: z.literal('costCenter'), code: z.string().trim().min(1).max(30), name: z.string().trim().min(1).max(120) }),
]);

export const POST = route({ auth: 'business.access', body }, async ({ body, session }) => {
  const db = getDb();
  if (body.kind === 'passenger') {
    const company = requireCompany(session!, 'employees.manage');
    await db.insert(passengers).values({ companyId: company.id, firstName: body.firstName, lastName: body.lastName, email: body.email || null, phone: body.phone || null });
  } else {
    const company = requireCompany(session!, 'costcenters.manage');
    const inserted = await db.insert(costCenters).values({ companyId: company.id, code: body.code, name: body.name }).onConflictDoNothing().returning();
    if (!inserted.length) throw conflict('duplicate');
  }
});

export const DELETE = route({ auth: 'business.access', body: z.object({ kind: z.enum(['passenger', 'costCenter']), id: z.uuid() }) }, async ({ body, session }) => {
  const db = getDb();
  if (body.kind === 'passenger') {
    const company = requireCompany(session!, 'employees.manage');
    await db.delete(passengers).where(and(eq(passengers.id, body.id), eq(passengers.companyId, company.id)));
  } else {
    const company = requireCompany(session!, 'costcenters.manage');
    // Cost centres stay referenced by past bookings, so they are only deactivated.
    await db.update(costCenters).set({ active: false }).where(and(eq(costCenters.id, body.id), eq(costCenters.companyId, company.id)));
  }
});

import { and, eq } from 'drizzle-orm';
import { z } from 'zod';
import { audit, changes } from '@/server/audit';
import { getDb } from '@/server/db';
import { companyRates } from '@/server/db/schema';
import { route } from '@/server/http/route';

const cents = z.number().int().min(0).max(10_000_000).nullable();
const body = z.object({ companyId: z.uuid(), vehicleClassId: z.uuid(), basePriceCents: cents, perKmCents: cents, perHourCents: cents, minFareCents: cents, perDayCents: cents });

export const PUT = route<z.output<typeof body>>({ auth: 'ops.companies', body }, async ({ body, session, ip }) => {
  const db = getDb();
  const { companyId, vehicleClassId, ...rates } = body;
  const [before] = await db.select().from(companyRates).where(and(eq(companyRates.companyId, companyId), eq(companyRates.vehicleClassId, vehicleClassId)));
  if (Object.values(rates).every((v) => v == null)) {
    await db.delete(companyRates).where(and(eq(companyRates.companyId, companyId), eq(companyRates.vehicleClassId, vehicleClassId)));
  } else {
    await db.insert(companyRates).values(body).onConflictDoUpdate({ target: [companyRates.companyId, companyRates.vehicleClassId], set: rates });
  }
  await audit({ actorUserId: session!.user.id, action: 'company.rates_updated', entity: 'company', entityId: companyId, data: { vehicleClassId, changes: changes(before, rates) }, ip });
});

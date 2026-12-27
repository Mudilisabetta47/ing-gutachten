import { and, desc, eq, isNull } from 'drizzle-orm';
import { z } from 'zod';
import { getDb } from '@/server/db';
import { timeEntries, vehicleHandovers, vehicles } from '@/server/db/schema';
import { badRequest, conflict, notFound } from '@/server/http/errors';
import { route } from '@/server/http/route';
import { driverForUser } from '@/server/rides/service';

const body = z.discriminatedUnion('action', [
  z.object({ action: z.literal('clockIn') }),
  z.object({ action: z.literal('clockOut'), breakMinutes: z.number().int().min(0).max(600) }),
  z.object({
    action: z.literal('handover'),
    vehicleId: z.uuid(),
    type: z.enum(['takeover', 'return']),
    odometerKm: z.number().int().min(0).max(5_000_000),
    fuelPercent: z.number().int().min(0).max(100).nullable(),
    clean: z.boolean(),
    notes: z.string().trim().max(1000).default(''),
  }),
]);

export const POST = route<z.output<typeof body>>({ auth: 'driver.access', body }, async ({ body, session }) => {
  const driver = await driverForUser(session!.user.id);
  const db = getDb();
  if (body.action === 'handover') {
    const [vehicle] = await db.select().from(vehicles).where(eq(vehicles.id, body.vehicleId));
    if (!vehicle) throw notFound();
    if (body.odometerKm < vehicle.odometerKm) throw badRequest('odometer_invalid');
    const { action: _action, ...values } = body;
    await db.insert(vehicleHandovers).values({ ...values, notes: values.notes || null, driverId: driver.id });
    await db.update(vehicles).set({ odometerKm: body.odometerKm }).where(eq(vehicles.id, vehicle.id));
    return { ok: true };
  }
  const [open] = await db.select().from(timeEntries).where(and(eq(timeEntries.driverId, driver.id), isNull(timeEntries.clockOutAt))).orderBy(desc(timeEntries.clockInAt)).limit(1);
  if (body.action === 'clockIn') {
    if (open) throw conflict();
    await db.insert(timeEntries).values({ driverId: driver.id, clockInAt: new Date() });
  } else {
    if (!open) throw conflict();
    await db.update(timeEntries).set({ clockOutAt: new Date(), breakMinutes: body.breakMinutes }).where(eq(timeEntries.id, open.id));
  }
  return { ok: true };
});

import { eq } from 'drizzle-orm';
import { z } from 'zod';
import { audit } from '@/server/audit';
import { actorFromSession } from '@/server/booking/context';
import { uploadDocument } from '@/server/documents/service';
import { getDb } from '@/server/db';
import { damageReports, vehicles } from '@/server/db/schema';
import { badRequest, notFound } from '@/server/http/errors';
import { route } from '@/server/http/route';
import { driverForUser } from '@/server/rides/service';

const meta = z.object({ vehicleId: z.uuid(), severity: z.enum(['minor', 'major', 'not_drivable']), description: z.string().trim().min(5).max(2000) });

export const POST = route({ auth: 'driver.access', limit: { name: 'damage', max: 20, windowSeconds: 600 } }, async ({ req, session, ip }) => {
  if (Number(req.headers.get('content-length') ?? 0) > 35 * 1024 * 1024) throw badRequest('file_too_large');
  const driver = await driverForUser(session!.user.id);
  const form = await req.formData();
  const data = meta.parse(Object.fromEntries([...form].filter(([k]) => k !== 'photos')));
  const [vehicle] = await getDb().select().from(vehicles).where(eq(vehicles.id, data.vehicleId));
  if (!vehicle) throw notFound();
  const [report] = await getDb().insert(damageReports).values({ ...data, driverId: driver.id }).returning();
  const photos = form.getAll('photos').filter((p): p is File => p instanceof File && p.size > 0).slice(0, 3);
  for (const file of photos) await uploadDocument({ ownerType: 'vehicle', ownerId: vehicle.id, kind: 'damage_photo', validUntil: null, file }, actorFromSession(session, ip));
  // A vehicle that cannot be driven is taken out of dispatch immediately.
  if (data.severity === 'not_drivable') await getDb().update(vehicles).set({ status: 'maintenance' }).where(eq(vehicles.id, vehicle.id));
  await audit({ actorUserId: session!.user.id, action: 'damage.reported', entity: 'vehicle', entityId: vehicle.id, data: { reportId: report!.id, severity: data.severity }, ip });
});

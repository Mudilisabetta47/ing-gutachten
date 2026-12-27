import { z } from 'zod';
import { actorFromSession } from '@/server/booking/context';
import { route } from '@/server/http/route';
import { flushNotificationsSoon } from '@/server/notifications/dispatch';
import { advanceRide, declineRide, driverForUser, recordPositions } from '@/server/rides/service';
import { DRIVER_FLOW } from '@/server/rides/state';

const lat = z.number().min(-90).max(90);
const lng = z.number().min(-180).max(180);

const body = z.discriminatedUnion('action', [
  z.object({
    action: z.literal('status'),
    to: z.enum(DRIVER_FLOW as [string, ...string[]]),
    lat: lat.nullable().optional(),
    lng: lng.nullable().optional(),
    odometerKm: z.number().int().min(0).max(5_000_000).nullable().optional(),
    waitingMinutes: z.number().int().min(0).max(1440).nullable().optional(),
    signature: z.string().startsWith('data:image/png;base64,').max(200_000).nullable().optional(),
    signedByName: z.string().trim().max(120).nullable().optional(),
  }),
  z.object({ action: z.literal('decline'), reason: z.string().trim().min(3).max(300) }),
  z.object({
    action: z.literal('positions'),
    points: z.array(z.object({ lat, lng, accuracy: z.number().min(0).nullable().optional(), speed: z.number().nullable().optional(), heading: z.number().min(0).max(360).nullable().optional(), recordedAt: z.iso.datetime().optional() })).min(1).max(100),
  }),
]);

export const POST = route<z.output<typeof body>, { id: string }>({ auth: 'driver.access', body }, async ({ body, params, session, ip }) => {
  const driver = await driverForUser(session!.user.id);
  const id = z.uuid().parse(params.id);
  const actor = actorFromSession(session, ip);
  if (body.action === 'positions') return recordPositions(id, driver.id, body.points);
  if (body.action === 'decline') await declineRide(id, driver.id, body.reason, actor);
  else {
    const { action: _action, to, ...rest } = body;
    await advanceRide(id, driver.id, { ...rest, to: to as (typeof DRIVER_FLOW)[number] }, actor);
  }
  flushNotificationsSoon();
  return { ok: true };
});

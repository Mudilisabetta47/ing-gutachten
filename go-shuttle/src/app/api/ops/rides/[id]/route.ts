import { z } from 'zod';
import { actorFromSession } from '@/server/booking/context';
import { addVehicleSlot, assignRide, checkAssignment, removeVehicleSlot, suggestAssignments } from '@/server/dispatch/service';
import { route } from '@/server/http/route';
import { flushNotificationsSoon } from '@/server/notifications/dispatch';
import { rideHistory } from '@/server/rides/service';

type P = { id: string };
const uuid = z.uuid();

export const GET = route<undefined, P>({ auth: 'ops.dispatch' }, async ({ req, params }) => {
  const id = uuid.parse(params.id);
  const q = req.nextUrl.searchParams;
  if (q.get('view') === 'suggestions') return { suggestions: await suggestAssignments(id) };
  if (q.get('view') === 'history') return rideHistory(id);
  return { findings: await checkAssignment(id, q.get('driverId') || null, q.get('vehicleId') || null) };
});

const body = z.object({ driverId: uuid.nullable(), vehicleId: uuid.nullable(), acknowledge: z.boolean().default(false) });

export const PUT = route<undefined, P>({ auth: 'ops.dispatch' }, async ({ params, session, ip }) => {
  await addVehicleSlot(uuid.parse(params.id), actorFromSession(session, ip));
});

export const DELETE = route<undefined, P>({ auth: 'ops.dispatch' }, async ({ params, session, ip }) => {
  await removeVehicleSlot(uuid.parse(params.id), actorFromSession(session, ip));
});

export const POST = route<z.output<typeof body>, P>({ auth: 'ops.dispatch', body }, async ({ body, params, session, ip }) => {
  const result = await assignRide(uuid.parse(params.id), body, actorFromSession(session, ip));
  flushNotificationsSoon();
  return { status: result.ride.status, findings: result.findings };
});

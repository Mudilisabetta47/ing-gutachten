import { route } from '@/server/http/route';
import { eventStream } from '@/server/realtime';
import { driverForUser } from '@/server/rides/service';

export const dynamic = 'force-dynamic';
export const GET = route({ auth: 'driver.access' }, async ({ req, session }) => {
  const driver = await driverForUser(session!.user.id);
  return eventStream([`driver:${driver.id}`], req.signal);
});

import { z } from 'zod';
import { actorFromSession } from '@/server/booking/context';
import { route } from '@/server/http/route';
import { broadcastToDrivers } from '@/server/support/service';

const body = z.object({ body: z.string().trim().min(2).max(500) });

export const POST = route<z.output<typeof body>>({ auth: 'ops.dispatch', body, limit: { name: 'broadcast', max: 20, windowSeconds: 600 } }, async ({ body, session, ip }) => {
  return { recipients: await broadcastToDrivers(body.body, actorFromSession(session, ip)) };
});

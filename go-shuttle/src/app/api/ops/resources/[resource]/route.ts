import { actorFromSession } from '@/server/booking/context';
import { route } from '@/server/http/route';
import { createResource } from '@/server/resources/service';
import { flushNotificationsSoon } from '@/server/notifications/dispatch';
import { z } from 'zod';

type P = { resource: string };

export const POST = route<Record<string, unknown>, P>({ auth: 'ops.access', body: z.record(z.string(), z.unknown()) }, async ({ body, params, session, ip }) => {
  const result = await createResource(params.resource, body, actorFromSession(session, ip));
  flushNotificationsSoon();
  return result;
});

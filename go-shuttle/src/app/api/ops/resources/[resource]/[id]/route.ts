import { z } from 'zod';
import { actorFromSession } from '@/server/booking/context';
import { route } from '@/server/http/route';
import { flushNotificationsSoon } from '@/server/notifications/dispatch';
import { deleteResource, updateResource } from '@/server/resources/service';

type P = { resource: string; id: string };

export const PATCH = route<Record<string, unknown>, P>({ auth: 'ops.access', body: z.record(z.string(), z.unknown()) }, async ({ body, params, session, ip }) => {
  await updateResource(params.resource, params.id, body, actorFromSession(session, ip));
  flushNotificationsSoon();
});

export const DELETE = route<undefined, P>({ auth: 'ops.access' }, async ({ params, session, ip }) => {
  await deleteResource(params.resource, params.id, actorFromSession(session, ip));
});

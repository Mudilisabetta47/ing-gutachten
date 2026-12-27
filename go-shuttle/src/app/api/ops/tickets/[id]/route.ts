import { z } from 'zod';
import { route } from '@/server/http/route';
import { flushNotificationsSoon } from '@/server/notifications/dispatch';
import { closeTicket, replyToTicket, ticketThread } from '@/server/support/service';

type P = { id: string };

export const GET = route<undefined, P>({ auth: 'ops.support' }, async ({ params }) => ticketThread(z.uuid().parse(params.id)));

const body = z.object({ message: z.string().trim().max(4000).default(''), close: z.boolean().default(false) });

export const POST = route<z.output<typeof body>, P>({ auth: 'ops.support', body }, async ({ body, params, session }) => {
  const id = z.uuid().parse(params.id);
  if (body.message) await replyToTicket(id, body.message, session!.user.id, true);
  if (body.close) await closeTicket(id);
  flushNotificationsSoon();
});

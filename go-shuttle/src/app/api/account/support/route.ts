import { z } from 'zod';
import { createContactRequest } from '@/server/content/contact';
import { route } from '@/server/http/route';
import { flushNotificationsSoon } from '@/server/notifications/dispatch';
import { replyToTicket } from '@/server/support/service';

const body = z.union([
  z.object({ ticketId: z.uuid(), message: z.string().trim().min(2).max(4000) }),
  z.object({ subject: z.string().trim().min(2).max(160), message: z.string().trim().min(5).max(4000), locale: z.enum(['de', 'en']) }),
]);

export const POST = route({ auth: 'account.access', body, limit: { name: 'support', max: 20, windowSeconds: 600 } }, async ({ body, session }) => {
  const user = session!.user;
  if ('ticketId' in body) await replyToTicket(body.ticketId, body.message, user.id, false);
  else await createContactRequest({ ...body, name: `${user.firstName} ${user.lastName}`, email: user.email, userId: user.id });
  flushNotificationsSoon();
});

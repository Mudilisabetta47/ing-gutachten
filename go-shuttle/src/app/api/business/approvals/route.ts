import { z } from 'zod';
import { actorFromSession } from '@/server/booking/context';
import { decideApproval } from '@/server/booking/service';
import { requireCompany } from '@/server/business/service';
import { route } from '@/server/http/route';
import { flushNotificationsSoon } from '@/server/notifications/dispatch';

export const POST = route({ auth: 'business.access', body: z.object({ bookingId: z.uuid(), approve: z.boolean() }) }, async ({ body, session, ip }) => {
  requireCompany(session!, 'bookings.approve');
  await decideApproval(body.bookingId, body.approve, actorFromSession(session, ip));
  flushNotificationsSoon();
});

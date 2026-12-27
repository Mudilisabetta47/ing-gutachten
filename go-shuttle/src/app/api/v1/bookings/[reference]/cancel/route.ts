import { getBookingByReference, requestCancellation } from '@/server/booking/service';
import { partnerRoute } from '@/server/http/partner';
import { flushNotificationsSoon } from '@/server/notifications/dispatch';

export const POST = partnerRoute<{ reference: string }>(async ({ req, actor, params }) => {
  const booking = await getBookingByReference(params.reference, { ...actor, company: { ...actor.company!, role: 'approver' } });
  const body = (await req.json().catch(() => ({}))) as { reason?: string };
  const result = await requestCancellation(booking, String(body.reason ?? '').slice(0, 500), actor);
  flushNotificationsSoon();
  return result;
});

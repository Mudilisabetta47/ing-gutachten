import { isStaff } from '@/server/auth/permissions';
import { requestActor } from '@/server/booking/request-actor';
import { createBooking } from '@/server/booking/service';
import { route } from '@/server/http/route';
import { flushNotificationsSoon } from '@/server/notifications/dispatch';
import { reportError } from '@/server/monitoring';
import { createCheckout } from '@/server/payments/stripe';
import { bookingSchema } from '@/shared/booking-schema';

export const POST = route({ auth: 'optional', body: bookingSchema, limit: { name: 'booking', max: 12, windowSeconds: 600 } }, async ({ req, body, session, ip }) => {
  const actor = await requestActor(req.nextUrl, session, ip);
  const staff = actor.role !== 'guest' && isStaff(actor.role);
  const { booking, accessToken, needsPayment } = await createBooking(body, actor, staff ? 'ops' : actor.company ? 'business' : actor.userId ? 'portal' : 'web');
  let checkoutUrl: string | null = null;
  // Staff send a payment link instead of paying themselves.
  if (needsPayment && !staff) {
    try {
      checkoutUrl = await createCheckout(booking, accessToken);
    } catch (error) {
      // The booking stays open; the confirmation page offers to retry payment.
      reportError(error, { where: 'checkout', reference: booking.reference });
    }
  }
  flushNotificationsSoon();
  return { reference: booking.reference, status: booking.status, token: accessToken, checkoutUrl, bookingId: staff ? booking.id : undefined };
});

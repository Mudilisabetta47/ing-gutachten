import { createBooking } from '@/server/booking/service';
import { partnerBooking } from '@/server/booking/partner-view';
import { companyBookings } from '@/server/business/service';
import { partnerRoute } from '@/server/http/partner';
import { flushNotificationsSoon } from '@/server/notifications/dispatch';
import { bookingSchema } from '@/shared/booking-schema';

export const GET = partnerRoute(async ({ actor }) => ({ bookings: (await companyBookings(actor.company!.id, { limit: 200 })).map((r) => partnerBooking(r.booking)) }));

export const POST = partnerRoute(async ({ req, actor }) => {
  const body = (await req.json()) as Record<string, unknown>;
  // API bookings are billed on invoice under the company's terms.
  const data = bookingSchema.parse({ ...body, customerType: 'business', paymentMethod: 'invoice', acceptTerms: body.acceptTerms });
  const { booking } = await createBooking(data, actor, 'api');
  flushNotificationsSoon();
  return Response.json(partnerBooking(booking), { status: 201 });
});

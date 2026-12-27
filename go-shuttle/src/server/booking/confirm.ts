import { eq } from 'drizzle-orm';
import { type DbOrTx } from '../db';
import { bookings, rides, type StoredRoute } from '../db/schema';
import { enqueueNotification } from '../notifications/outbox';
import { bookingMailData } from './mail';

type Booking = typeof bookings.$inferSelect;

/** Estimated occupancy of driver and vehicle, used for conflict detection. */
export function expectedEnd(booking: Pick<Booking, 'tripType' | 'durationHours' | 'durationS' | 'extraWaitingMinutes'>, pickupAt: Date, route?: StoredRoute | null) {
  const minutes =
    booking.tripType === 'hourly'
      ? (booking.durationHours ?? 1) * 60
      : Math.ceil((route?.durationS ?? booking.durationS ?? 3600) / 60) + 15 + booking.extraWaitingMinutes;
  return new Date(pickupAt.getTime() + minutes * 60_000);
}

export async function createRides(booking: Booking, tx: DbOrTx) {
  const legs = [
    { leg: 1, pickup: booking.pickup, dropoff: booking.dropoff, stops: booking.stops, pickupAt: booking.pickupAt },
    ...(booking.tripType === 'return' && booking.returnAt && booking.dropoff
      ? [{ leg: 2, pickup: booking.dropoff, dropoff: booking.pickup, stops: [...booking.stops].reverse(), pickupAt: booking.returnAt }]
      : []),
  ];
  await tx
    .insert(rides)
    .values(legs.map((l) => ({ bookingId: booking.id, ...l, expectedEndAt: expectedEnd(booking, l.pickupAt, booking.route) })))
    .onConflictDoNothing();
}

/** Moves a booking to "confirmed", creates its rides and informs the customer. */
export async function confirmBooking(bookingId: string, tx: DbOrTx): Promise<Booking> {
  const [booking] = await tx.update(bookings).set({ status: 'confirmed', confirmedAt: new Date() }).where(eq(bookings.id, bookingId)).returning();
  await createRides(booking!, tx);
  const data = bookingMailData(booking!);
  await enqueueNotification({ template: 'booking_confirmed', to: booking!.contactEmail, locale: booking!.locale, data }, tx);
  await enqueueNotification({ channel: 'sms', template: 'booking_confirmed', to: booking!.contactPhone, locale: booking!.locale, data }, tx);
  return booking!;
}

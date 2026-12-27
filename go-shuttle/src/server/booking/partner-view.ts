import type { Booking } from './service';

/** Stable public shape of a booking for the partner API. */
export const partnerBooking = (b: Booking) => ({
  reference: b.reference,
  status: b.status,
  paymentStatus: b.paymentStatus,
  tripType: b.tripType,
  pickup: b.pickup,
  dropoff: b.dropoff,
  stops: b.stops,
  pickupAt: b.pickupAt.toISOString(),
  returnAt: b.returnAt?.toISOString() ?? null,
  passengers: b.passengerCount,
  luggage: b.luggageCount,
  passengerName: b.passengerName ?? b.contactName,
  grossCents: b.grossCents,
  currency: b.currency,
  createdAt: b.createdAt.toISOString(),
});

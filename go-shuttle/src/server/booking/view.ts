/** Customer-facing representation of a booking (no internal fields). */
import { asc, eq } from 'drizzle-orm';
import { getDb } from '../db';
import { drivers, invoices, rides, users, vehicleClasses, vehicles } from '../db/schema';
import { stripeConfigured } from '../env';
import { trackingUrl } from '../tracking';
import { canChange, openChangeRequest } from './changes';
import { cancellationTerms, type Booking } from './service';

export async function bookingView(booking: Booking, locale: 'de' | 'en') {
  const db = getDb();
  const [vehicleClass] = await db.select().from(vehicleClasses).where(eq(vehicleClasses.id, booking.vehicleClassId));
  const rideRows = await db
    .select({ ride: rides, driverName: users.firstName, plate: vehicles.plate, model: vehicles.model, manufacturer: vehicles.manufacturer })
    .from(rides)
    .leftJoin(drivers, eq(drivers.id, rides.driverId))
    .leftJoin(users, eq(users.id, drivers.userId))
    .leftJoin(vehicles, eq(vehicles.id, rides.vehicleId))
    .where(eq(rides.bookingId, booking.id))
    .orderBy(asc(rides.leg));
  const terms = await cancellationTerms(booking);
  const invoiceRows = await db.select({ id: invoices.id, number: invoices.number, type: invoices.type }).from(invoices).where(eq(invoices.bookingId, booking.id));
  const started = rideRows.some((r) => !['unassigned', 'assigned', 'accepted', 'cancelled'].includes(r.ride.status));
  const [changeable, pendingChange] = await Promise.all([canChange(booking), openChangeRequest(booking.id)]);

  return {
    reference: booking.reference,
    status: booking.status,
    paymentStatus: booking.paymentStatus,
    paymentMethod: booking.paymentMethod,
    tripType: booking.tripType,
    pickup: booking.pickup.address,
    dropoff: booking.dropoff?.address ?? null,
    stops: booking.stops.map((s) => s.address),
    pickupAt: booking.pickupAt.toISOString(),
    returnAt: booking.returnAt?.toISOString() ?? null,
    durationHours: booking.durationHours,
    passengers: booking.passengerCount,
    luggage: booking.luggageCount,
    flightNumber: booking.flightNumber,
    vehicleClass: vehicleClass?.name[locale] ?? '',
    vehicleClassCode: vehicleClass?.code ?? '',
    lines: booking.lines,
    voucherCents: booking.voucherCents,
    canChange: changeable && !pendingChange,
    changeRequested: Boolean(pendingChange),
    change: {
      pickup: booking.pickup,
      dropoff: booking.dropoff,
      stops: booking.stops,
      flightNumber: booking.flightNumber,
      wishes: booking.wishes,
    },
    grossCents: booking.grossCents,
    netCents: booking.netCents,
    vatCents: booking.vatCents,
    vatRatePercent: booking.vatRatePercent,
    canPayOnline: booking.status === 'pending_payment' && booking.paymentStatus !== 'paid' && stripeConfigured() && booking.grossCents != null,
    canCancel: ['quote_requested', 'pending_approval', 'pending_payment', 'confirmed'].includes(booking.status) && !started && !booking.cancellationRequestedAt,
    cancellationRequested: Boolean(booking.cancellationRequestedAt) && booking.status !== 'cancelled',
    cancellationFree: terms.free,
    cancellationFeeCents: terms.feeCents,
    invoices: invoiceRows,
    rides: rideRows.map((r) => ({
      id: r.ride.id,
      leg: r.ride.leg,
      status: r.ride.status,
      pickupAt: r.ride.pickupAt.toISOString(),
      driver: r.driverName,
      vehicle: r.plate ? `${r.manufacturer} ${r.model} · ${r.plate}` : null,
      trackingUrl: r.ride.driverId && !['completed', 'cancelled'].includes(r.ride.status) ? trackingUrl(r.ride, locale) : null,
    })),
    repeat: { pickup: booking.pickup, dropoff: booking.dropoff, stops: booking.stops },
  };
}

export type BookingView = Awaited<ReturnType<typeof bookingView>>;

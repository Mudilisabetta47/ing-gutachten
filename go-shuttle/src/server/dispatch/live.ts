import { and, desc, eq, gte, inArray, lt, or } from 'drizzle-orm';
import { getDb } from '../db';
import { bookings, drivers, positions, rides, shifts, users, vehicles } from '../db/schema';
import { LIVE_STATUSES } from '../tracking';
import { unreadFromDrivers } from '../support/service';

/** Active rides with latest positions, plus every driver's current state. */
export async function liveOverview(now = new Date()) {
  const db = getDb();
  const rows = await db
    .select({ ride: rides, reference: bookings.reference, passenger: bookings.passengerName, contact: bookings.contactName, driverFirst: users.firstName, driverLast: users.lastName, plate: vehicles.plate, model: vehicles.model })
    .from(rides)
    .innerJoin(bookings, eq(bookings.id, rides.bookingId))
    .leftJoin(drivers, eq(drivers.id, rides.driverId))
    .leftJoin(users, eq(users.id, drivers.userId))
    .leftJoin(vehicles, eq(vehicles.id, rides.vehicleId))
    .where(or(inArray(rides.status, LIVE_STATUSES), and(inArray(rides.status, ['assigned', 'accepted']), gte(rides.pickupAt, new Date(now.getTime() - 3600_000)), lt(rides.pickupAt, new Date(now.getTime() + 3 * 3600_000)))))
    .orderBy(rides.pickupAt);

  const active = await Promise.all(rows.map(async (r) => {
    const live = LIVE_STATUSES.includes(r.ride.status);
    const [position] = live ? await db.select().from(positions).where(eq(positions.rideId, r.ride.id)).orderBy(desc(positions.recordedAt)).limit(1) : [];
    // A ride that should have started but has no ETA is flagged as late, too.
    const overdue = !live && r.ride.pickupAt < now ? Math.round((now.getTime() - r.ride.pickupAt.getTime()) / 60_000) : 0;
    return {
      id: r.ride.id,
      reference: r.reference,
      status: r.ride.status,
      pickupAt: r.ride.pickupAt.toISOString(),
      pickup: r.ride.pickup,
      dropoff: r.ride.dropoff,
      etaAt: r.ride.etaAt?.toISOString() ?? null,
      delayMinutes: Math.max(r.ride.delayMinutes, overdue),
      driverId: r.ride.driverId,
      driver: r.driverFirst ? `${r.driverFirst} ${r.driverLast}` : null,
      vehicle: r.plate ? `${r.plate} · ${r.model}` : null,
      passenger: r.passenger ?? r.contact,
      position: position ? { lat: position.lat, lng: position.lng, heading: position.heading, recordedAt: position.recordedAt.toISOString() } : null,
    };
  }));

  const driverRows = await db.select({ id: drivers.id, status: drivers.status, first: users.firstName, last: users.lastName }).from(drivers).innerJoin(users, eq(users.id, drivers.userId)).orderBy(users.lastName);
  const onShift = await db.select({ driverId: shifts.driverId }).from(shifts).where(and(lt(shifts.startsAt, now), gte(shifts.endsAt, now)));
  const unread = await unreadFromDrivers();
  return {
    rides: active,
    drivers: driverRows.map((d) => ({
      id: d.id,
      name: `${d.first} ${d.last}`,
      state: active.some((a) => a.driverId === d.id && LIVE_STATUSES.includes(a.status)) ? ('driving' as const) : d.status !== 'active' ? ('off' as const) : onShift.some((s) => s.driverId === d.id) ? ('available' as const) : ('off' as const),
      unread: unread.filter((u) => u.driverId === d.id).length,
    })),
  };
}

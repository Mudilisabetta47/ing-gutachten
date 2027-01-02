import { and, asc, eq, gte, inArray, lt, ne, sql } from 'drizzle-orm';
import { formatDateTime } from '@/shared/time';
import { audit } from '../audit';
import type { Actor } from '../booking/context';
import { bookingMailData } from '../booking/mail';
import { evaluate, loadComplianceData, type Finding } from '../compliance';
import { getPricingSettings } from '../content/queries';
import { getDb, type DbOrTx } from '../db';
import { bookings, drivers, rideEvents, rides, shifts, users, vehicleClasses, vehicles } from '../db/schema';
import { conflict, notFound } from '../http/errors';
import { enqueueNotification } from '../notifications/outbox';
import { publish } from '../realtime';
import { trackingUrl } from '../tracking';
import { deadheadKm, detectConflicts, type RideSlot } from './conflicts';

const ACTIVE = ['assigned', 'accepted', 'en_route', 'arrived', 'passenger_on_board', 'in_progress', 'destination_reached', 'completed'] as const;

const slot = (r: typeof rides.$inferSelect, reference?: string): RideSlot => ({ id: r.id, pickupAt: r.pickupAt, expectedEndAt: r.expectedEndAt, pickup: r.pickup, dropoff: r.dropoff, reference });

/** Rides with booking data for the board; `from`/`to` are instants. */
export async function listRides(from: Date, to: Date, db: DbOrTx = getDb()) {
  return db
    .select({ ride: rides, booking: bookings, vehicleClass: vehicleClasses })
    .from(rides)
    .innerJoin(bookings, eq(bookings.id, rides.bookingId))
    .innerJoin(vehicleClasses, eq(vehicleClasses.id, bookings.vehicleClassId))
    .where(and(gte(rides.pickupAt, from), lt(rides.pickupAt, to), ne(rides.status, 'cancelled')))
    .orderBy(asc(rides.pickupAt));
}

export async function listResources() {
  const db = getDb();
  const [driverRows, vehicleRows] = await Promise.all([
    db.select({ driver: drivers, firstName: users.firstName, lastName: users.lastName }).from(drivers).innerJoin(users, eq(users.id, drivers.userId)).where(ne(drivers.status, 'inactive')).orderBy(asc(users.lastName)),
    db.select({ vehicle: vehicles, classCode: vehicleClasses.code, classRank: vehicleClasses.tier }).from(vehicles).innerJoin(vehicleClasses, eq(vehicleClasses.id, vehicles.vehicleClassId)).where(ne(vehicles.status, 'inactive')).orderBy(asc(vehicles.plate)),
  ]);
  return { drivers: driverRows, vehicles: vehicleRows };
}

/** Everything needed to judge assignments around a ride, loaded once. */
async function loadContext(rideId: string, db: DbOrTx) {
  const [row] = await db
    .select({ ride: rides, booking: bookings, vehicleClass: vehicleClasses })
    .from(rides)
    .innerJoin(bookings, eq(bookings.id, rides.bookingId))
    .innerJoin(vehicleClasses, eq(vehicleClasses.id, bookings.vehicleClassId))
    .where(eq(rides.id, rideId));
  if (!row) throw notFound();
  const window = 36 * 3600_000;
  const from = new Date(row.ride.pickupAt.getTime() - window);
  const to = new Date(row.ride.pickupAt.getTime() + window);
  // Sequential on purpose: `db` may be a transaction bound to a single connection.
  const others = await db.select().from(rides).where(and(gte(rides.pickupAt, from), lt(rides.pickupAt, to), inArray(rides.status, [...ACTIVE]), ne(rides.id, rideId)));
  const shiftRows = await db.select().from(shifts).where(and(gte(shifts.endsAt, from), lt(shifts.startsAt, to)));
  const [resources, settings] = await Promise.all([listResources(), getPricingSettings()]);
  const compliance = await loadComplianceData(resources.drivers.map((d) => d.driver.id), resources.vehicles.map((v) => v.vehicle.id), db);
  // Groups: the other vehicles on the same leg of this booking.
  const siblings = await db.select().from(rides).where(and(eq(rides.bookingId, row.ride.bookingId), eq(rides.leg, row.ride.leg), ne(rides.id, rideId), ne(rides.status, 'cancelled')));
  return { row, others, shiftRows, resources, settings, compliance, siblings };
}

type Context = Awaited<ReturnType<typeof loadContext>>;

function assess(ctx: Context, driverId: string | null, vehicleId: string | null): Finding[] {
  const { row, others, shiftRows, resources, compliance, siblings } = ctx;
  const group = siblings.length > 0;
  const driverRow = driverId ? resources.drivers.find((d) => d.driver.id === driverId) : null;
  const vehicleRow = vehicleId ? resources.vehicles.find((v) => v.vehicle.id === vehicleId) : null;
  if (driverId && !driverRow) return [{ code: 'driver_unavailable', severity: 'block' }];
  if (vehicleId && !vehicleRow) return [{ code: 'vehicle_unavailable', severity: 'block' }];
  const findings = detectConflicts({
    // With several vehicles the seats are judged together below, not per vehicle.
    ride: { ...slot(row.ride), passengers: group ? 0 : row.booking.passengerCount, luggage: group ? 0 : row.booking.luggageCount, vehicleClassRank: row.vehicleClass.tier },
    driver: driverRow
      ? {
          id: driverRow.driver.id,
          status: driverRow.driver.status,
          otherRides: others.filter((o) => o.driverId === driverRow.driver.id).map((o) => slot(o)),
          shifts: shiftRows.filter((s) => s.driverId === driverRow.driver.id),
        }
      : null,
    vehicle: vehicleRow
      ? {
          id: vehicleRow.vehicle.id,
          status: vehicleRow.vehicle.status,
          seats: vehicleRow.vehicle.seats,
          luggage: vehicleRow.vehicle.luggageCapacity,
          classRank: vehicleRow.classRank,
          otherRides: others.filter((o) => o.vehicleId === vehicleRow.vehicle.id).map((o) => slot(o)),
        }
      : null,
  });
  if (group && vehicleRow) {
    const seats = [vehicleRow.vehicle.id, ...siblings.map((s) => s.vehicleId)].reduce((sum, id) => sum + (resources.vehicles.find((v) => v.vehicle.id === id)?.vehicle.seats ?? 0), 0);
    if (seats < row.booking.passengerCount) findings.push({ code: 'group_seats', severity: 'warn', detail: `${seats}/${row.booking.passengerCount}` });
  }
  const input = { day: compliance.dayOf(row.ride.pickupAt), vehicleClassId: row.booking.vehicleClassId, airport: compliance.isAirport(row.ride.pickup) || compliance.isAirport(row.ride.dropoff) };
  if (driverRow) findings.push(...evaluate(compliance.rules, 'driver', driverRow.driver, input, compliance.docsFor(driverRow.driver.id)));
  if (vehicleRow) findings.push(...evaluate(compliance.rules, 'vehicle', vehicleRow.vehicle, input, compliance.docsFor(vehicleRow.vehicle.id)));
  return findings;
}

export async function checkAssignment(rideId: string, driverId: string | null, vehicleId: string | null) {
  return assess(await loadContext(rideId, getDb()), driverId, vehicleId);
}

/** The same check inside a running transaction (after a ride has been moved). */
export async function findingsFor(rideId: string, driverId: string | null, vehicleId: string | null, db: DbOrTx) {
  return assess(await loadContext(rideId, db), driverId, vehicleId);
}

/** Best feasible driver/vehicle pairs: no blockers, then fewest warnings, least empty driving, lightest day. */
export async function suggestAssignments(rideId: string, limit = 5) {
  const ctx = await loadContext(rideId, getDb());
  const base = { lat: ctx.settings.baseLat, lng: ctx.settings.baseLng };
  const target = slot(ctx.row.ride);
  const suggestions = [];
  for (const d of ctx.resources.drivers) {
    const mine = ctx.others.filter((o) => o.driverId === d.driver.id).map((o) => slot(o));
    const shift = ctx.shiftRows.find((s) => s.driverId === d.driver.id && s.startsAt <= target.pickupAt && s.endsAt >= target.expectedEndAt);
    for (const v of ctx.resources.vehicles) {
      const findings = assess(ctx, d.driver.id, v.vehicle.id);
      if (findings.some((f) => f.severity === 'block')) continue;
      const km = deadheadKm(target, mine, base);
      // The booked class first, then the closest quality level.
      const classGap = Math.abs(v.classRank - ctx.row.vehicleClass.tier) + (v.vehicle.vehicleClassId === ctx.row.booking.vehicleClassId ? 0 : 1);
      const sameShiftVehicle = shift?.vehicleId === v.vehicle.id;
      const score = findings.length * 100 + km + mine.length * 5 + classGap * 25 - (sameShiftVehicle ? 20 : 0);
      suggestions.push({ driverId: d.driver.id, vehicleId: v.vehicle.id, driver: `${d.firstName} ${d.lastName}`, vehicle: `${v.vehicle.plate} · ${v.vehicle.model}`, deadheadKm: km, warnings: findings, score });
    }
  }
  return suggestions.sort((a, b) => a.score - b.score).slice(0, limit);
}

/**
 * Assigns (or clears) driver and vehicle. Blocking conflicts are refused;
 * warnings need `acknowledge`. The check and write happen under an advisory lock
 * so two dispatchers cannot double-book a resource concurrently.
 */
export async function assignRide(rideId: string, input: { driverId: string | null; vehicleId: string | null; acknowledge?: boolean }, actor: Actor) {
  const result = await getDb().transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext('dispatch'))`);
    const ctx = await loadContext(rideId, tx);
    const { ride, booking } = ctx.row;
    if (!['unassigned', 'assigned', 'accepted'].includes(ride.status)) throw conflict('invalid_transition');
    const findings = assess(ctx, input.driverId, input.vehicleId);
    const blocked = findings.filter((f) => f.severity === 'block');
    if (blocked.length || (findings.length && !input.acknowledge)) throw conflict('assignment_conflict', { findings, canAcknowledge: !blocked.length });

    const driverChanged = ride.driverId !== input.driverId;
    const complete = Boolean(input.driverId && input.vehicleId);
    const base = { lat: ctx.settings.baseLat, lng: ctx.settings.baseLng };
    const [updated] = await tx
      .update(rides)
      .set({
        driverId: input.driverId,
        vehicleId: input.vehicleId,
        status: input.driverId ? (driverChanged || ride.status === 'unassigned' ? 'assigned' : ride.status) : 'unassigned',
        acceptedAt: driverChanged ? null : ride.acceptedAt,
        deadheadKm: input.driverId ? deadheadKm(slot(ride), ctx.others.filter((o) => o.driverId === input.driverId).map((o) => slot(o)), base) : null,
      })
      .where(eq(rides.id, rideId))
      .returning();
    await tx.insert(rideEvents).values({ rideId, actorUserId: actor.userId, type: input.driverId ? 'assigned' : 'unassigned', fromStatus: ride.status, toStatus: updated!.status });
    await audit({ actorUserId: actor.userId, action: 'ride.assigned', entity: 'ride', entityId: rideId, data: { driverId: input.driverId, vehicleId: input.vehicleId, warnings: findings.map((f) => f.code) }, ip: actor.ip }, tx);

    const vehicleChanged = ride.vehicleId !== input.vehicleId;
    if (complete && (driverChanged || vehicleChanged)) {
      const driver = ctx.resources.drivers.find((d) => d.driver.id === input.driverId)!;
      const vehicle = ctx.resources.vehicles.find((v) => v.vehicle.id === input.vehicleId)!.vehicle;
      const data = {
        ...bookingMailData(booking),
        when: formatDateTime(ride.pickupAt, booking.locale),
        driver: driver.firstName,
        vehicle: `${vehicle.manufacturer} ${vehicle.model}, ${vehicle.plate}`,
        trackingUrl: trackingUrl(updated!, booking.locale),
      };
      await enqueueNotification({ template: 'driver_assigned', to: booking.contactEmail, locale: booking.locale, data }, tx);
      await enqueueNotification({ channel: 'sms', template: 'driver_assigned', to: booking.contactPhone, locale: booking.locale, data }, tx);
    }
    return { ride: updated!, findings };
  });
  await publish({ topic: 'ops', type: 'ride', rideId });
  if (result.ride.driverId) await publish({ topic: `driver:${result.ride.driverId}`, type: 'ride', rideId });
  return result;
}

/** Adds another vehicle for the same leg (group transfers). */
export async function addVehicleSlot(rideId: string, actor: Actor) {
  await getDb().transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext('dispatch'))`);
    const [ride] = await tx.select().from(rides).where(eq(rides.id, rideId));
    if (!ride) throw notFound();
    if (!['unassigned', 'assigned', 'accepted'].includes(ride.status)) throw conflict('invalid_transition');
    const units = await tx.select({ unit: rides.unit }).from(rides).where(and(eq(rides.bookingId, ride.bookingId), eq(rides.leg, ride.leg)));
    const unit = Math.max(...units.map((u) => u.unit)) + 1;
    if (unit > 12) throw conflict('invalid_transition');
    await tx.insert(rides).values({ bookingId: ride.bookingId, leg: ride.leg, unit, pickup: ride.pickup, dropoff: ride.dropoff, stops: ride.stops, pickupAt: ride.pickupAt, expectedEndAt: ride.expectedEndAt });
    await audit({ actorUserId: actor.userId, action: 'ride.vehicle_added', entity: 'booking', entityId: ride.bookingId, data: { leg: ride.leg, unit }, ip: actor.ip }, tx);
  });
  await publish({ topic: 'ops', type: 'ride', rideId });
}

/** Removes an additional vehicle that nobody has been assigned to. */
export async function removeVehicleSlot(rideId: string, actor: Actor) {
  const [removed] = await getDb().delete(rides).where(and(eq(rides.id, rideId), eq(rides.status, 'unassigned'), sql`${rides.unit} > 1`)).returning();
  if (!removed) throw conflict('invalid_transition');
  await audit({ actorUserId: actor.userId, action: 'ride.vehicle_removed', entity: 'booking', entityId: removed.bookingId, data: { leg: removed.leg, unit: removed.unit }, ip: actor.ip });
  await publish({ topic: 'ops', type: 'ride', rideId });
}

/** Utilisation: booked minutes per driver relative to their shift minutes. */
export function utilisation(
  rideRows: { driverId: string | null; pickupAt: Date; expectedEndAt: Date }[],
  shiftRows: { driverId: string; startsAt: Date; endsAt: Date }[],
) {
  const minutes = (a: Date, b: Date) => Math.max(0, (b.getTime() - a.getTime()) / 60_000);
  const booked = new Map<string, number>();
  const planned = new Map<string, number>();
  for (const r of rideRows) if (r.driverId) booked.set(r.driverId, (booked.get(r.driverId) ?? 0) + minutes(r.pickupAt, r.expectedEndAt));
  for (const s of shiftRows) planned.set(s.driverId, (planned.get(s.driverId) ?? 0) + minutes(s.startsAt, s.endsAt));
  return Object.fromEntries(
    [...new Set([...booked.keys(), ...planned.keys()])].map((id) => [id, { bookedMinutes: Math.round(booked.get(id) ?? 0), shiftMinutes: Math.round(planned.get(id) ?? 0) }]),
  );
}

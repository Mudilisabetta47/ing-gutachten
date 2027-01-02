import { and, asc, desc, eq, gte, inArray, lt } from 'drizzle-orm';
import { audit } from '../audit';
import { chargeWaitingTime, waitingMinutesBetween, type AfterCommit } from '../booking/adjustments';
import type { Actor } from '../booking/context';
import { bookingMailData } from '../booking/mail';
import { completeBookingIfDone } from '../booking/service';
import { getProviderSettings, isPlaceholder } from '../content/queries';
import { getDb } from '../db';
import { bookings, drivers, positions, rideEvents, rides, vehicles } from '../db/schema';
import { env } from '../env';
import { estimateDriveMinutes, estimateRoadKm } from '../geo';
import { badRequest, conflict, forbidden, notFound } from '../http/errors';
import { enqueueNotification } from '../notifications/outbox';
import { publish } from '../realtime';
import { encrypt } from '../security/crypto';
import { LIVE_STATUSES, trackingUrl } from '../tracking';
import { DRIVER_FLOW, nextStatus, type RideStatus } from './state';

export async function driverForUser(userId: string) {
  const [driver] = await getDb().select().from(drivers).where(eq(drivers.userId, userId));
  if (!driver || driver.status === 'inactive') throw forbidden();
  return driver;
}

/** A driver only ever sees rides assigned to them. */
async function ownRide(rideId: string, driverId: string) {
  const [ride] = await getDb().select().from(rides).where(and(eq(rides.id, rideId), eq(rides.driverId, driverId)));
  if (!ride) throw notFound();
  return ride;
}

export async function driverRides(driverId: string, from: Date, to: Date) {
  return getDb()
    .select({ ride: rides, booking: bookings, plate: vehicles.plate, model: vehicles.model })
    .from(rides)
    .innerJoin(bookings, eq(bookings.id, rides.bookingId))
    .leftJoin(vehicles, eq(vehicles.id, rides.vehicleId))
    .where(and(eq(rides.driverId, driverId), gte(rides.pickupAt, from), lt(rides.pickupAt, to), inArray(rides.status, [...DRIVER_FLOW])))
    .orderBy(asc(rides.pickupAt));
}

export async function driverRide(rideId: string, driverId: string) {
  const ride = await ownRide(rideId, driverId);
  const db = getDb();
  const [booking] = await db.select().from(bookings).where(eq(bookings.id, ride.bookingId));
  const [vehicle] = ride.vehicleId ? await db.select().from(vehicles).where(eq(vehicles.id, ride.vehicleId)) : [];
  return { ride, booking: booking!, vehicle: vehicle ?? null };
}

export type Transition = {
  to: RideStatus;
  lat?: number | null;
  lng?: number | null;
  odometerKm?: number | null;
  waitingMinutes?: number | null;
  signature?: string | null;
  signedByName?: string | null;
};

const STAMP: Partial<Record<RideStatus, 'acceptedAt' | 'enRouteAt' | 'arrivedAt' | 'onBoardAt' | 'reachedAt' | 'completedAt'>> = {
  accepted: 'acceptedAt',
  en_route: 'enRouteAt',
  arrived: 'arrivedAt',
  passenger_on_board: 'onBoardAt',
  destination_reached: 'reachedAt',
  completed: 'completedAt',
};

export async function advanceRide(rideId: string, driverId: string, input: Transition, actor: Actor) {
  const ride = await ownRide(rideId, driverId);
  // Repeating the current step (offline retry) is harmless.
  if (ride.status === input.to) return ride;
  if (nextStatus(ride.status) !== input.to) throw conflict('invalid_transition');
  if (input.to === 'passenger_on_board' && input.odometerKm == null) throw badRequest('odometer_required');
  if (input.to === 'completed') {
    if (input.odometerKm == null) throw badRequest('odometer_required');
    if (ride.odometerStartKm != null && input.odometerKm < ride.odometerStartKm) throw badRequest('odometer_invalid');
  }

  let billing: AfterCommit = async () => {};
  const updated = await getDb().transaction(async (tx) => {
    const set: Partial<typeof rides.$inferInsert> = { status: input.to };
    const stamp = STAMP[input.to];
    if (stamp) set[stamp] = new Date();
    if (input.to === 'passenger_on_board') set.odometerStartKm = input.odometerKm;
    if (input.to === 'completed') set.odometerEndKm = input.odometerKm;
    // Measured from arrival (or the agreed time) to boarding; the driver may correct it.
    if (input.waitingMinutes != null) set.waitingMinutes = input.waitingMinutes;
    else if (input.to === 'passenger_on_board') set.waitingMinutes = waitingMinutesBetween(ride.arrivedAt, ride.pickupAt, new Date());
    if (input.signature) {
      set.signatureEnc = encrypt(input.signature);
      set.signedByName = input.signedByName ?? null;
    }
    const [row] = await tx.update(rides).set(set).where(and(eq(rides.id, rideId), eq(rides.status, ride.status))).returning();
    if (!row) throw conflict('invalid_transition');
    await tx.insert(rideEvents).values({ rideId, actorUserId: actor.userId, type: 'status', fromStatus: ride.status, toStatus: input.to, lat: input.lat, lng: input.lng });

    const [booking] = await tx.select().from(bookings).where(eq(bookings.id, row.bookingId));
    const data = { ...bookingMailData(booking!), trackingUrl: trackingUrl(row, booking!.locale) };
    const template = input.to === 'en_route' ? 'ride_en_route' : input.to === 'arrived' ? 'driver_arrived' : null;
    if (template) {
      await enqueueNotification({ template, to: booking!.contactEmail, locale: booking!.locale, data }, tx);
      await enqueueNotification({ channel: 'sms', template, to: booking!.contactPhone, locale: booking!.locale, data }, tx);
    }
    if (input.to === 'completed') {
      if (row.vehicleId && input.odometerKm != null) {
        const [vehicle] = await tx.select().from(vehicles).where(eq(vehicles.id, row.vehicleId));
        if (vehicle && input.odometerKm > vehicle.odometerKm) await tx.update(vehicles).set({ odometerKm: input.odometerKm }).where(eq(vehicles.id, vehicle.id));
      }
      billing = await chargeWaitingTime(row.id, tx);
      await completeBookingIfDone(row.bookingId, tx);
    }
    await audit({ actorUserId: actor.userId, action: `ride.${input.to}`, entity: 'ride', entityId: rideId, ip: actor.ip }, tx);
    return row;
  });
  await billing();
  await publish({ topic: 'ops', type: 'ride', rideId });
  await publish({ topic: `ride:${rideId}`, type: 'status' });
  return updated;
}

export async function declineRide(rideId: string, driverId: string, reason: string, actor: Actor) {
  const ride = await ownRide(rideId, driverId);
  if (ride.status !== 'assigned') throw conflict('invalid_transition');
  await getDb().transaction(async (tx) => {
    await tx.update(rides).set({ status: 'unassigned', driverId: null }).where(eq(rides.id, rideId));
    await tx.insert(rideEvents).values({ rideId, actorUserId: actor.userId, type: 'declined', fromStatus: 'assigned', toStatus: 'unassigned', note: reason });
    const provider = await getProviderSettings();
    if (!isPlaceholder(provider.email)) {
      await enqueueNotification({ template: 'staff_alert', to: provider.email, locale: 'de', data: { title: 'Fahrt abgelehnt', body: reason, url: `${env().APP_URL}/ops/dispatch` } }, tx);
    }
    await audit({ actorUserId: actor.userId, action: 'ride.declined', entity: 'ride', entityId: rideId, data: { reason }, ip: actor.ip }, tx);
  });
  await publish({ topic: 'ops', type: 'ride', rideId });
}

export type PositionInput = { lat: number; lng: number; accuracy?: number | null; speed?: number | null; heading?: number | null; recordedAt?: string };

export const DELAY_THRESHOLD_MIN = 10;

/**
 * Stores location points – only while the ride is live – and keeps ETA and
 * delay up to date. ETA uses a road estimate, not live traffic.
 */
export async function recordPositions(rideId: string, driverId: string, points: PositionInput[], now = new Date()) {
  const ride = await ownRide(rideId, driverId);
  if (!LIVE_STATUSES.includes(ride.status)) throw conflict('tracking_inactive');
  const rows = points
    .map((p) => ({ p, at: p.recordedAt ? new Date(p.recordedAt) : now }))
    // Drop implausible timestamps (clock skew or replay).
    .filter(({ at }) => at.getTime() <= now.getTime() + 60_000 && at.getTime() >= now.getTime() - 6 * 3600_000)
    .map(({ p, at }) => ({ rideId, driverId, lat: p.lat, lng: p.lng, accuracyM: p.accuracy ?? null, speedMps: p.speed ?? null, heading: p.heading ?? null, recordedAt: at }));
  if (!rows.length) return { etaAt: ride.etaAt, delayMinutes: ride.delayMinutes };
  await getDb().insert(positions).values(rows);

  const latest = rows.reduce((a, b) => (a.recordedAt > b.recordedAt ? a : b));
  const approaching = ride.status === 'en_route';
  const target = approaching ? ride.pickup : ride.dropoff;
  let etaAt: Date | null = null;
  let delayMinutes = ride.delayMinutes;
  if (ride.status === 'en_route' || ride.status === 'in_progress' || ride.status === 'passenger_on_board') {
    etaAt = target ? new Date(now.getTime() + estimateDriveMinutes(estimateRoadKm(latest, target)) * 60_000) : null;
    if (approaching && etaAt) delayMinutes = Math.max(0, Math.round((etaAt.getTime() - ride.pickupAt.getTime()) / 60_000));
  }
  await getDb().update(rides).set({ etaAt, delayMinutes }).where(eq(rides.id, rideId));
  if (approaching && delayMinutes >= DELAY_THRESHOLD_MIN && !ride.delayNotifiedAt) await notifyDelay(rideId, delayMinutes);
  await publish({ topic: 'ops', type: 'position', rideId });
  await publish({ topic: `ride:${rideId}`, type: 'position' });
  return { etaAt, delayMinutes };
}

/** Informs the customer once per ride. */
export async function notifyDelay(rideId: string, minutes: number) {
  await getDb().transaction(async (tx) => {
    const [ride] = await tx.select().from(rides).where(eq(rides.id, rideId)).for('update');
    if (!ride || ride.delayNotifiedAt) return;
    await tx.update(rides).set({ delayNotifiedAt: new Date(), delayMinutes: minutes }).where(eq(rides.id, rideId));
    const [booking] = await tx.select().from(bookings).where(eq(bookings.id, ride.bookingId));
    const data = { ...bookingMailData(booking!), minutes, trackingUrl: trackingUrl(ride, booking!.locale) };
    await enqueueNotification({ template: 'delay_warning', to: booking!.contactEmail, locale: booking!.locale, data }, tx);
    await enqueueNotification({ channel: 'sms', template: 'delay_warning', to: booking!.contactPhone, locale: booking!.locale, data }, tx);
  });
}

export async function rideHistory(rideId: string) {
  const db = getDb();
  const [events, track] = await Promise.all([
    db.select().from(rideEvents).where(eq(rideEvents.rideId, rideId)).orderBy(asc(rideEvents.createdAt)),
    db.select().from(positions).where(eq(positions.rideId, rideId)).orderBy(desc(positions.recordedAt)).limit(1000),
  ]);
  return { events, track: track.reverse() };
}

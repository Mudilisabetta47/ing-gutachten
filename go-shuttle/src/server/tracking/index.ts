/**
 * Time-limited public tracking links: `<rideId>~<hmac>`. (No dot: the locale
 * proxy treats dotted paths as files.) Nothing secret is
 * stored; rotating a ride's nonce revokes links that were already sent.
 */
import { desc, eq } from 'drizzle-orm';
import { getDb } from '../db';
import { drivers, positions, rides, users, vehicles } from '../db/schema';
import { env } from '../env';
import { getProviderSettings, isPlaceholder } from '../content/queries';
import { hmac, safeEqual } from '../security/crypto';

type Ride = typeof rides.$inferSelect;

const signature = (ride: Pick<Ride, 'id' | 'trackingNonce'>) => hmac(`track:${ride.id}:${ride.trackingNonce}`);
export const trackingToken = (ride: Pick<Ride, 'id' | 'trackingNonce'>) => `${ride.id}~${signature(ride)}`;
export const trackingUrl = (ride: Pick<Ride, 'id' | 'trackingNonce'>, locale: string) => `${env().APP_URL}${locale === 'de' ? '' : `/${locale}`}/track/${trackingToken(ride)}`;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/** Statuses in which the vehicle position may be disclosed. */
export const LIVE_STATUSES: Ride['status'][] = ['en_route', 'arrived', 'passenger_on_board', 'in_progress', 'destination_reached'];

export const OPENS_BEFORE_MS = 24 * 3600_000;
export const CLOSES_AFTER_COMPLETION_MS = 2 * 3600_000;
export const CLOSES_AFTER_EXPECTED_END_MS = 6 * 3600_000;

export function linkWindow(ride: Pick<Ride, 'pickupAt' | 'completedAt' | 'expectedEndAt'>) {
  return {
    from: new Date(ride.pickupAt.getTime() - OPENS_BEFORE_MS),
    until: ride.completedAt ? new Date(ride.completedAt.getTime() + CLOSES_AFTER_COMPLETION_MS) : new Date(ride.expectedEndAt.getTime() + CLOSES_AFTER_EXPECTED_END_MS),
  };
}

export type TrackingState = 'invalid' | 'not_yet' | 'expired' | 'ok';

/** Returns only what the holder of the link is allowed to know. */
export async function trackRide(token: string, now = new Date()) {
  const [rideId, sig] = token.split('~');
  if (!rideId || !sig || !UUID.test(rideId)) return { state: 'invalid' as const };
  const db = getDb();
  const [ride] = await db.select().from(rides).where(eq(rides.id, rideId));
  if (!ride || !safeEqual(sig, signature(ride))) return { state: 'invalid' as const };
  if (ride.status === 'cancelled') return { state: 'expired' as const };
  const window = linkWindow(ride);
  if (now < window.from) return { state: 'not_yet' as const, opensAt: window.from.toISOString() };
  if (now > window.until) return { state: 'expired' as const };

  const [driver] = ride.driverId
    ? await db.select({ firstName: users.firstName }).from(drivers).innerJoin(users, eq(users.id, drivers.userId)).where(eq(drivers.id, ride.driverId))
    : [];
  const [vehicle] = ride.vehicleId
    ? await db.select({ manufacturer: vehicles.manufacturer, model: vehicles.model, plate: vehicles.plate }).from(vehicles).where(eq(vehicles.id, ride.vehicleId))
    : [];
  const live = LIVE_STATUSES.includes(ride.status);
  const [position] = live ? await db.select().from(positions).where(eq(positions.rideId, ride.id)).orderBy(desc(positions.recordedAt)).limit(1) : [];
  const provider = await getProviderSettings();

  return {
    state: 'ok' as const,
    ride: {
      status: ride.status,
      pickupAt: ride.pickupAt.toISOString(),
      pickup: ride.pickup,
      dropoff: ride.dropoff,
      etaAt: live ? (ride.etaAt?.toISOString() ?? null) : null,
      delayMinutes: ride.delayMinutes,
      driverFirstName: driver?.firstName ?? null,
      vehicle: vehicle ? `${vehicle.manufacturer} ${vehicle.model}` : null,
      plate: vehicle?.plate ?? null,
      position: position ? { lat: position.lat, lng: position.lng, heading: position.heading, recordedAt: position.recordedAt.toISOString() } : null,
      contactPhone: isPlaceholder(provider.phone) ? null : provider.phone,
    },
  };
}

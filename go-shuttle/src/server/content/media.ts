import 'server-only';
import { existsSync } from 'node:fs';
import { join } from 'node:path';

/** Returns the public URL of a licensed photo/video if it has been added under public/media. */
export function media(...candidates: string[]): string | null {
  const hit = candidates.find((path) => existsSync(join(process.cwd(), 'public', 'media', path)));
  return hit ? `/media/${hit}` : null;
}

/** Shared photographs cover services that have no picture of their own. */
const SERVICE_FALLBACK: Record<string, string> = {
  chauffeur: 'interior.jpg',
  airport: 'airport.jpg',
  business: 'business.jpg',
  vip: 'fleet/first.jpg',
  hotel: 'hero.jpg',
  'trade-fair': 'business.jpg',
  'event-shuttle': 'fleet/business_van.jpg',
  wedding: 'fleet/first.jpg',
  'long-distance': 'road.jpg',
  hourly: 'interior.jpg',
  'staff-shuttle': 'fleet/business_van.jpg',
  artists: 'fleet/vip_van.jpg',
  custom: 'road.jpg',
};

export const servicePhoto = (key: string) => media(`services/${key}.jpg`, SERVICE_FALLBACK[key] ?? 'hero.jpg');
const FLEET_FALLBACK: Record<string, string> = { premium_shuttle: 'fleet/business_van.jpg', group: 'fleet/business_van.jpg' };
export const fleetPhoto = (code: string) => media(`fleet/${code}.jpg`, FLEET_FALLBACK[code] ?? 'fleet/business.jpg');

/** A photograph uploaded in the admin area wins over the file in public/media. */
export function fleetPhotoUrl(c: { id: string; code: string; imageKey: string | null }) {
  const token = c.imageKey?.match(/\/([\w-]+)\.bin$/)?.[1];
  return token ? `/api/media/fleet/${c.id}/${token}` : fleetPhoto(c.code);
}
export const cityPhoto = (key: string) => media(`cities/${key}.jpg`, 'city.jpg');
export const airportPhoto = (iata: string) => media(`airports/${iata.toLowerCase()}.jpg`, 'airport.jpg');

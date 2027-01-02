import type { FleetClass } from '@/components/site/fleet-showcase';
import { pick } from '@/i18n/config';
import { cached } from '../redis';
import { fleetPhotoUrl } from './media';
import { getVehicleClasses } from './queries';

export async function fleetForLocale(locale: string): Promise<FleetClass[]> {
  const rows = await cached('vehicle-classes', 60, () => getVehicleClasses());
  return rows.map((c) => ({
    code: c.code,
    name: pick(c.name, locale),
    description: pick(c.description, locale),
    examples: c.examples,
    photo: fleetPhotoUrl(c),
    onRequestOnly: c.onRequestOnly,
    maxPassengers: c.maxPassengers,
    maxLuggage: c.maxLuggage,
  }));
}

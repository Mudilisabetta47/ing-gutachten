import { env, mapsProviderName } from '../env';
import { devProvider } from './dev';
import { googleProvider } from './google';
import { mapboxProvider } from './mapbox';
import type { MapsProvider } from './types';

export type { MapsProvider, Suggestion } from './types';

export function mapsProvider(): MapsProvider | null {
  switch (mapsProviderName()) {
    case 'mapbox':
      return mapboxProvider(env().MAPBOX_TOKEN!);
    case 'google':
      return googleProvider(env().GOOGLE_MAPS_API_KEY!);
    case 'dev':
      return devProvider;
    default:
      return null;
  }
}

import type { GeoPoint, StoredRoute } from '../db/schema';

export type Suggestion = { id: string; label: string; detail: string; point?: GeoPoint };

export interface MapsProvider {
  readonly name: 'mapbox' | 'google' | 'dev';
  suggest(query: string, locale: string, session: string): Promise<Suggestion[]>;
  retrieve(id: string, locale: string, session: string): Promise<GeoPoint | null>;
  /** Returns authoritative coordinates for a client-supplied point, or null if unknown. */
  resolve(point: GeoPoint, locale: string): Promise<GeoPoint | null>;
  route(points: GeoPoint[], departAt: Date | null): Promise<StoredRoute | null>;
}

export class MapsError extends Error {}

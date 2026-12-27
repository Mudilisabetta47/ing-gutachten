import type { GeoPoint } from '../db/schema';
import { MapsError, type MapsProvider } from './types';

async function json<T>(url: URL): Promise<T> {
  const res = await fetch(url, { signal: AbortSignal.timeout(8000) });
  if (!res.ok) throw new MapsError(`Mapbox ${res.status}`);
  return (await res.json()) as T;
}

type Feature = {
  id: string;
  geometry: { coordinates: [number, number] };
  properties: { mapbox_id: string; name: string; place_formatted?: string; full_address?: string };
};

export function mapboxProvider(token: string): MapsProvider {
  const geocode = async (params: Record<string, string>) => {
    const url = new URL('https://api.mapbox.com/search/geocode/v6/forward');
    for (const [k, v] of Object.entries({ ...params, access_token: token })) url.searchParams.set(k, v);
    return (await json<{ features: Feature[] }>(url)).features;
  };
  const toPoint = (f: Feature): GeoPoint => ({
    address: f.properties.full_address ?? [f.properties.name, f.properties.place_formatted].filter(Boolean).join(', '),
    lng: f.geometry.coordinates[0],
    lat: f.geometry.coordinates[1],
    placeId: f.properties.mapbox_id,
  });

  return {
    name: 'mapbox',
    async resolve(point, locale) {
      const [feature] = await geocode({ q: point.address.slice(0, 256), language: locale, limit: '1' });
      return feature ? toPoint(feature) : null;
    },
    async suggest(query, locale) {
      const features = await geocode({ q: query, language: locale, autocomplete: 'true', country: 'de,nl,dk,at,ch,be,pl,fr,lu,cz', limit: '6', proximity: '8.8017,53.0793' });
      return features.map((f) => ({ id: f.properties.mapbox_id, label: f.properties.name, detail: f.properties.place_formatted ?? '', point: toPoint(f) }));
    },
    async retrieve(id, locale) {
      const [feature] = await geocode({ q: id, language: locale, limit: '1' });
      return feature ? toPoint(feature) : null;
    },
    async route(points, departAt) {
      const coords = points.map((p) => `${p.lng},${p.lat}`).join(';');
      // driving-traffic uses live and predicted traffic; it supports ≤ 3 coordinates with depart_at.
      const traffic = points.length <= 25;
      const url = new URL(`https://api.mapbox.com/directions/v5/mapbox/${traffic ? 'driving-traffic' : 'driving'}/${coords}`);
      url.searchParams.set('geometries', 'geojson');
      url.searchParams.set('overview', 'simplified');
      url.searchParams.set('access_token', token);
      if (departAt && departAt.getTime() > Date.now() && points.length <= 3) url.searchParams.set('depart_at', departAt.toISOString().slice(0, 16) + 'Z');
      const data = await json<{ routes?: { distance: number; duration: number; geometry: { coordinates: [number, number][] } }[] }>(url);
      const route = data.routes?.[0];
      if (!route) return null;
      return {
        provider: 'mapbox',
        distanceM: Math.round(route.distance),
        durationS: Math.round(route.duration),
        trafficAware: traffic,
        estimated: false,
        geometry: route.geometry.coordinates,
      };
    },
  };
}

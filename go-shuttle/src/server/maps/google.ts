import type { GeoPoint } from '../db/schema';
import { MapsError, type MapsProvider } from './types';

async function json<T>(url: string, init: RequestInit): Promise<T> {
  const res = await fetch(url, { ...init, signal: AbortSignal.timeout(8000) });
  if (!res.ok) throw new MapsError(`Google Maps ${res.status}`);
  return (await res.json()) as T;
}

/** Decodes Google's encoded polyline into [lng, lat] pairs. */
export function decodePolyline(encoded: string): [number, number][] {
  const points: [number, number][] = [];
  let index = 0;
  let lat = 0;
  let lng = 0;
  const next = () => {
    let shift = 0;
    let result = 0;
    let byte: number;
    do {
      byte = encoded.charCodeAt(index++) - 63;
      result |= (byte & 0x1f) << shift;
      shift += 5;
    } while (byte >= 0x20);
    return result & 1 ? ~(result >> 1) : result >> 1;
  };
  while (index < encoded.length) {
    lat += next();
    lng += next();
    points.push([lng / 1e5, lat / 1e5]);
  }
  return points;
}

export function googleProvider(key: string): MapsProvider {
  const headers = (mask: string) => ({ 'content-type': 'application/json', 'x-goog-api-key': key, 'x-goog-fieldmask': mask });
  const waypoint = (p: GeoPoint) => ({ location: { latLng: { latitude: p.lat, longitude: p.lng } } });

  return {
    name: 'google',
    async resolve(point, locale) {
      const id = point.placeId ?? (await this.suggest(point.address, locale, ''))[0]?.id;
      return id ? this.retrieve(id, locale, '') : null;
    },
    async suggest(query, locale, session) {
      const data = await json<{
        suggestions?: { placePrediction: { placeId: string; structuredFormat: { mainText: { text: string }; secondaryText?: { text: string } } } }[];
      }>('https://places.googleapis.com/v1/places:autocomplete', {
        method: 'POST',
        headers: headers('suggestions.placePrediction.placeId,suggestions.placePrediction.structuredFormat'),
        body: JSON.stringify({ input: query, languageCode: locale, sessionToken: session, includedRegionCodes: ['de', 'nl', 'dk', 'at', 'ch', 'be', 'pl', 'fr', 'lu', 'cz'] }),
      });
      return (data.suggestions ?? []).map(({ placePrediction: p }) => ({
        id: p.placeId,
        label: p.structuredFormat.mainText.text,
        detail: p.structuredFormat.secondaryText?.text ?? '',
      }));
    },
    async retrieve(id, locale, session) {
      const url = `https://places.googleapis.com/v1/places/${encodeURIComponent(id)}?languageCode=${locale}&sessionToken=${encodeURIComponent(session)}`;
      const place = await json<{ formattedAddress?: string; location?: { latitude: number; longitude: number } }>(url, {
        headers: headers('formattedAddress,location'),
      });
      if (!place.location) return null;
      return { address: place.formattedAddress ?? id, lat: place.location.latitude, lng: place.location.longitude, placeId: id };
    },
    async route(points, departAt) {
      const [origin, ...rest] = points;
      const destination = rest.pop()!;
      const data = await json<{ routes?: { distanceMeters: number; duration: string; polyline: { encodedPolyline: string } }[] }>(
        'https://routes.googleapis.com/directions/v2:computeRoutes',
        {
          method: 'POST',
          headers: headers('routes.distanceMeters,routes.duration,routes.polyline.encodedPolyline'),
          body: JSON.stringify({
            origin: waypoint(origin!),
            destination: waypoint(destination),
            intermediates: rest.map(waypoint),
            travelMode: 'DRIVE',
            routingPreference: 'TRAFFIC_AWARE',
            departureTime: departAt && departAt.getTime() > Date.now() + 60_000 ? departAt.toISOString() : undefined,
          }),
        },
      );
      const route = data.routes?.[0];
      if (!route) return null;
      return {
        provider: 'google',
        distanceM: route.distanceMeters,
        durationS: parseInt(route.duration, 10),
        trafficAware: true,
        estimated: false,
        geometry: decodePolyline(route.polyline.encodedPolyline),
      };
    },
  };
}

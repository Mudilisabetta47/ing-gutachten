/**
 * Offline development provider: a small gazetteer and distance estimates.
 * Never selected in production (see env.mapsProviderName).
 */
import { airportPages, cities } from '@/content/locations';
import type { GeoPoint } from '../db/schema';
import { estimateDriveMinutes, estimateRoadKm } from '../geo';
import type { MapsProvider } from './types';

const extra: GeoPoint[] = [
  { address: 'Bremen Hauptbahnhof, Bahnhofsplatz 15, 28195 Bremen', lat: 53.0831, lng: 8.8138 },
  { address: 'Überseestadt, 28217 Bremen', lat: 53.0965, lng: 8.7625 },
  { address: 'Hamburg Hauptbahnhof, Hachmannplatz 16, 20099 Hamburg', lat: 53.5528, lng: 10.0067 },
  { address: 'Elbphilharmonie, Platz der Deutschen Einheit 4, 20457 Hamburg', lat: 53.5413, lng: 9.9841 },
  { address: 'Hannover Hauptbahnhof, Ernst-August-Platz 1, 30159 Hannover', lat: 52.3767, lng: 9.741 },
  { address: 'Messegelände Hannover, 30521 Hannover', lat: 52.3226, lng: 9.8082 },
  { address: 'Oldenburg Hauptbahnhof, 26122 Oldenburg', lat: 53.1442, lng: 8.2226 },
  { address: 'Travemünde, 23570 Lübeck', lat: 53.9575, lng: 10.868 },
  { address: 'Columbus Cruise Center, 27568 Bremerhaven', lat: 53.5652, lng: 8.5564 },
  { address: 'Worpswede, 27726 Worpswede', lat: 53.2229, lng: 8.9247 },
];

const places: GeoPoint[] = [
  ...extra,
  ...airportPages.map((a) => ({ address: `${a.name.de} (${a.iata})`, lat: a.lat, lng: a.lng })),
  ...cities.map((c) => ({ address: `${c.name.de}, Deutschland`, lat: c.lat, lng: c.lng })),
].map((p, i) => ({ ...p, placeId: `dev:${i}` }));

const fold = (s: string) => s.toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss');

export const devProvider: MapsProvider = {
  name: 'dev',
  async suggest(query) {
    const words = fold(query).split(/\s+/).filter(Boolean);
    return places
      .filter((p) => words.every((w) => fold(p.address).includes(w)))
      .slice(0, 6)
      .map((p) => {
        const [label, ...rest] = p.address.split(', ');
        return { id: p.placeId!, label: label!, detail: rest.join(', '), point: p };
      });
  },
  async retrieve(id) {
    return places.find((p) => p.placeId === id) ?? null;
  },
  async resolve(point) {
    const known = places.find((p) => p.placeId === point.placeId) ?? places.find((p) => fold(p.address) === fold(point.address));
    if (known) return known;
    // Free-form coordinates are accepted in development only.
    return point.placeId ? null : point;
  },
  async route(points) {
    let km = 0;
    for (let i = 1; i < points.length; i++) km += estimateRoadKm(points[i - 1]!, points[i]!);
    return {
      provider: 'dev',
      distanceM: Math.round(km * 1000),
      durationS: estimateDriveMinutes(km) * 60,
      trafficAware: false,
      estimated: true,
      geometry: points.map((p) => [p.lng, p.lat]),
    };
  },
};

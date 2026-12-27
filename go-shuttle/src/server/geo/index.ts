export type LatLng = { lat: number; lng: number };

export function haversineKm(a: LatLng, b: LatLng): number {
  const R = 6371;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos((a.lat * Math.PI) / 180) * Math.cos((b.lat * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

export const withinRadius = (point: LatLng, center: LatLng, radiusKm: number) => haversineKm(point, center) <= radiusKm;

/** Road distance estimate used where no routing provider is available. */
export const estimateRoadKm = (a: LatLng, b: LatLng) => haversineKm(a, b) * 1.28;

export const estimateDriveMinutes = (km: number) => Math.round(km < 25 ? (km / 32) * 60 : 47 + ((km - 25) / 82) * 60);

export type Area = { lat: number; lng: number; radiusKm: number; active: boolean };

/** A trip is inside the service area when its pickup lies in any active area. */
export const inServiceArea = (pickup: LatLng, areas: Area[]) => areas.some((a) => a.active && withinRadius(pickup, a, a.radiusKm));

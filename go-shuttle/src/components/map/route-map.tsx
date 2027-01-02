'use client';

import { motion } from 'motion/react';
import { useReducedMotion } from '@/components/motion/use-reduced-motion';
import { useEffect, useRef } from 'react';
import { cities } from '@/content/locations';
import { GERMANY_BORDER } from '@/shared/germany';

export type MapPoint = { lat: number; lng: number; kind: 'pickup' | 'dropoff' | 'stop' | 'vehicle' | 'alert' | 'base'; label?: string; heading?: number | null };

type Props = { points: MapPoint[]; geometry?: [number, number][]; styleUrl: string | null; label: string; className?: string; tone?: 'light' | 'dark'; minSpan?: number };

/** Interactive tiles via MapLibre when a style is configured, otherwise a schematic vector map. */
export function RouteMap(props: Props) {
  return props.styleUrl ? <TileMap {...props} styleUrl={props.styleUrl} /> : <SchematicMap {...props} />;
}

const COLORS = { pickup: '#101b30', dropoff: '#2454f4', stop: '#8ea6f9', vehicle: '#157f5b', alert: '#d97706', base: '#8a94a8' };
const DARK_COLORS = { pickup: '#dbe3ff', dropoff: '#6b8cff', stop: '#8ea6f9', vehicle: '#34d399', alert: '#fbbf24', base: '#5f6d8c' };
const TONES = {
  light: { ground: 'bg-mist', land: '#fff', border: '#aab3c2', city: '#8a94a8', cityText: '#5b6577', line: '#2454f4', halo: '#fff', text: '#101b30', colors: COLORS },
  dark: { ground: 'bg-navy-950', land: '#131f38', border: '#33456b', city: '#57678a', cityText: '#8796b6', line: '#6b8cff', halo: '#0b1222', text: '#fff', colors: DARK_COLORS },
};

/** Light line map with city names for orientation; no tiles or third-party requests. */
function SchematicMap({ points, geometry, label, className, tone = 'light', minSpan = 1.2 }: Props) {
  const reduced = useReducedMotion();
  const look = TONES[tone];
  const all: [number, number][] = [...(geometry ?? []), ...points.map((p) => [p.lng, p.lat] as [number, number])];
  if (!all.length) return <div className={`rounded-lg ${look.ground} ${className ?? ''}`} />;
  const k = Math.cos((52 * Math.PI) / 180);
  const xs = all.map(([lng]) => lng * k);
  const ys = all.map(([, lat]) => -lat);
  const [left, right, top, bottom] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  // Keep a sensible minimum window and the 16:10 aspect ratio.
  const span = Math.max((right - left) * 1.5, (bottom - top) * 1.5 * 1.6, minSpan);
  const minX = (left + right) / 2 - span / 2;
  const minY = (top + bottom) / 2 - span / 3.2;
  const scale = 640 / span;
  const px = (lng: number) => (lng * k - minX) * scale;
  const py = (lat: number) => (-lat - minY) * scale;
  const path = (list: [number, number][]) => list.map(([lng, lat], i) => `${i ? 'L' : 'M'}${px(lng).toFixed(1)} ${py(lat).toFixed(1)}`).join(' ');
  const line = geometry && geometry.length > 1 ? path(geometry) : '';
  // Cities inside the window that do not collide with a marker.
  const places = cities.filter((city) => {
    const [x, y] = [px(city.lng), py(city.lat)];
    return x > 20 && x < 600 && y > 20 && y < 380 && points.every((p) => Math.hypot(px(p.lng) - x, py(p.lat) - y) > 34);
  });

  return (
    <svg viewBox="0 0 640 400" className={`rounded-lg ${look.ground} ${className ?? ''}`} role="img" aria-label={label} preserveAspectRatio="xMidYMid slice">
      <path d={path(GERMANY_BORDER.map(([lat, lng]) => [lng, lat]))} fill={look.land} stroke={look.border} strokeWidth="1" />
      {places.map((city) => (
        <g key={city.key}>
          <rect x={px(city.lng) - 2.5} y={py(city.lat) - 2.5} width="5" height="5" fill={look.city} />
          <text x={px(city.lng) + 8} y={py(city.lat) + 4} fill={look.cityText} fontSize="12">
            {city.name.de}
          </text>
        </g>
      ))}
      {line && <motion.path key={line} d={line} fill="none" stroke={look.line} strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" initial={{ pathLength: reduced ? 1 : 0 }} animate={{ pathLength: 1 }} transition={{ duration: 1.3, ease: [0.65, 0, 0.35, 1] }} />}
      {points.map((p, i) => (
        <motion.g key={`${p.kind}-${i}`} initial={false} animate={{ x: px(p.lng), y: py(p.lat) }} transition={{ duration: reduced ? 0 : 0.9, ease: 'easeInOut' }}>
          <rect x="-8" y="-8" width="16" height="16" fill={look.colors[p.kind]} stroke={look.halo} strokeWidth="3" />
          {p.label && (
            <text y={p.kind === 'base' ? 24 : -16} textAnchor="middle" fill={look.text} fontSize="13" fontWeight="600" stroke={look.halo} strokeWidth="3" paintOrder="stroke">
              {p.label}
            </text>
          )}
        </motion.g>
      ))}
    </svg>
  );
}

function TileMap({ points, geometry, styleUrl, label, className }: Props & { styleUrl: string }) {
  const container = useRef<HTMLDivElement>(null);
  const state = useRef<{ map: import('maplibre-gl').Map; markers: import('maplibre-gl').Marker[]; lib: typeof import('maplibre-gl') } | null>(null);
  const latest = useRef({ points, geometry });
  useEffect(() => {
    latest.current = { points, geometry };
  });

  const draw = (fit: boolean) => {
    const current = state.current;
    if (!current || !current.map.isStyleLoaded()) return;
    const { map, lib } = current;
    const { points: pts, geometry: line } = latest.current;
    const data = { type: 'Feature' as const, properties: {}, geometry: { type: 'LineString' as const, coordinates: line ?? [] } };
    const source = map.getSource('route') as import('maplibre-gl').GeoJSONSource | undefined;
    if (source) source.setData(data);
    else {
      map.addSource('route', { type: 'geojson', data });
      map.addLayer({ id: 'route', type: 'line', source: 'route', paint: { 'line-color': '#2454f4', 'line-width': 4 }, layout: { 'line-cap': 'round', 'line-join': 'round' } });
    }
    current.markers.forEach((m) => m.remove());
    current.markers = pts.map((p) => new lib.Marker({ color: COLORS[p.kind] }).setLngLat([p.lng, p.lat]).addTo(map));
    const all: [number, number][] = [...(line ?? []), ...pts.map((p) => [p.lng, p.lat] as [number, number])];
    if (fit && all.length) {
      const bounds = all.reduce((b, c) => b.extend(c), new lib.LngLatBounds(all[0], all[0]));
      map.fitBounds(bounds, { padding: 56, maxZoom: 13, duration: 700 });
    }
  };

  useEffect(() => {
    let cancelled = false;
    void Promise.all([import('maplibre-gl'), import('maplibre-gl/dist/maplibre-gl.css')]).then(([lib]) => {
      if (cancelled || !container.current) return;
      const map = new lib.Map({ container: container.current, style: styleUrl, center: [9.5, 52.8], zoom: 6, cooperativeGestures: true });
      state.current = { map, markers: [], lib };
      map.on('load', () => draw(true));
    });
    return () => {
      cancelled = true;
      state.current?.map.remove();
      state.current = null;
    };
  }, [styleUrl]);

  const shape = JSON.stringify(geometry);
  useEffect(() => draw(true), [shape]);
  useEffect(() => draw(false), [points]);

  return <div ref={container} role="region" aria-label={label} className={`overflow-hidden rounded-lg ${className ?? ''}`} />;
}

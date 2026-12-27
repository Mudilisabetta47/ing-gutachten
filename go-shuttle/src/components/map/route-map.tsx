'use client';

import { motion, useReducedMotion } from 'motion/react';
import { useEffect, useRef } from 'react';
import { GERMANY_BORDER } from '@/shared/germany';

export type MapPoint = { lat: number; lng: number; kind: 'pickup' | 'dropoff' | 'stop' | 'vehicle'; label?: string; heading?: number | null };

type Props = { points: MapPoint[]; geometry?: [number, number][]; styleUrl: string | null; label: string; className?: string };

/** Interactive tiles via MapLibre when a style is configured, otherwise a schematic vector map. */
export function RouteMap(props: Props) {
  return props.styleUrl ? <TileMap {...props} styleUrl={props.styleUrl} /> : <SchematicMap {...props} />;
}

const COLORS = { pickup: '#ffffff', dropoff: '#2454f4', stop: '#8ea6f9', vehicle: '#22c58b' };

function SchematicMap({ points, geometry, label, className }: Props) {
  const reduced = useReducedMotion();
  const all: [number, number][] = [...(geometry ?? []), ...points.map((p) => [p.lng, p.lat] as [number, number])];
  if (!all.length) return <div className={`rounded-lg bg-navy-900 ${className ?? ''}`} />;
  const k = Math.cos((52 * Math.PI) / 180);
  const xs = all.map(([lng]) => lng * k);
  const ys = all.map(([, lat]) => -lat);
  let [minX, maxX, minY, maxY] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  // Keep a sensible minimum window and the 16:10 aspect ratio.
  const span = Math.max((maxX - minX) * 1.35, (maxY - minY) * 1.35 * 1.6, 0.5);
  const cx = (minX + maxX) / 2;
  const cy = (minY + maxY) / 2;
  minX = cx - span / 2;
  minY = cy - span / 3.2;
  const scale = 640 / span;
  const px = (lng: number) => (lng * k - minX) * scale;
  const py = (lat: number) => (-lat - minY) * scale;
  const path = (list: [number, number][]) => list.map(([lng, lat], i) => `${i ? 'L' : 'M'}${px(lng).toFixed(1)} ${py(lat).toFixed(1)}`).join(' ');
  const route = geometry && geometry.length > 1 ? geometry : null;
  // Estimated routes are straight segments; bend them slightly so they read as a connection.
  const curved =
    route && route.length <= 7
      ? route
          .map(([lng, lat], i) => {
            if (!i) return `M${px(lng)} ${py(lat)}`;
            const [a, b] = [px(route[i - 1]![0]), py(route[i - 1]![1])];
            const [c, d] = [px(lng), py(lat)];
            return `Q${(a + c) / 2 + (d - b) * 0.12} ${(b + d) / 2 - (c - a) * 0.12} ${c} ${d}`;
          })
          .join(' ')
      : route
        ? path(route)
        : '';

  return (
    <svg viewBox="0 0 640 400" className={`rounded-lg bg-navy-900 ${className ?? ''}`} role="img" aria-label={label} preserveAspectRatio="xMidYMid slice">
      {Array.from({ length: 12 }, (_, i) => (
        <g key={i} stroke="#fff" strokeOpacity="0.05">
          <path d={`M0 ${i * 40}H640`} />
          <path d={`M${i * 58} 0V400`} />
        </g>
      ))}
      <path d={path(GERMANY_BORDER.map(([lat, lng]) => [lng, lat]))} fill="#fff" fillOpacity="0.03" stroke="#8ea6f9" strokeOpacity="0.3" />
      {curved && (
        <>
          <path d={curved} fill="none" stroke="#2454f4" strokeOpacity="0.25" strokeWidth="12" strokeLinecap="round" strokeLinejoin="round" />
          <motion.path key={curved} d={curved} fill="none" stroke="#5a7df7" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" initial={{ pathLength: reduced ? 1 : 0 }} animate={{ pathLength: 1 }} transition={{ duration: 1.3, ease: [0.65, 0, 0.35, 1] }} />
        </>
      )}
      {points.map((p, i) => (
        <motion.g key={`${p.kind}-${i}`} initial={false} animate={{ x: px(p.lng), y: py(p.lat) }} transition={{ duration: reduced ? 0 : 0.9, ease: 'easeInOut' }}>
          <circle r={p.kind === 'vehicle' ? 11 : 9} fill={COLORS[p.kind]} stroke="#101b30" strokeWidth="3" />
          {p.label && (
            <text y={-16} textAnchor="middle" fill="#fff" fontSize="13" fontWeight="700" stroke="#101b30" strokeWidth="3" paintOrder="stroke">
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
  latest.current = { points, geometry };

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
    current.markers = pts.map((p) => new lib.Marker({ color: p.kind === 'pickup' ? '#101b30' : COLORS[p.kind] }).setLngLat([p.lng, p.lat]).addTo(map));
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
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [styleUrl]);

  const shape = JSON.stringify(geometry);
  useEffect(() => draw(true), [shape]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => draw(false), [points]); // eslint-disable-line react-hooks/exhaustive-deps

  return <div ref={container} role="region" aria-label={label} className={`overflow-hidden rounded-lg ${className ?? ''}`} />;
}

'use client';

import { useLocale, useTranslations } from 'next-intl';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { liveOverview } from '@/server/dispatch/live';
import { formatDateTime, formatTime } from '@/shared/time';
import { api } from '../api';
import { Empty, PageTitle, Panel } from '../app/ui';
import { RouteMap, type MapPoint } from '../map/route-map';
import { statusTone } from '@/shared/status-tone';
import { Chat } from './chat';
import { Drawer } from './drawer';

type Live = Awaited<ReturnType<typeof liveOverview>>;

export function LiveView({ initial, mapStyleUrl }: { initial: Live; mapStyleUrl: string | null }) {
  const t = useTranslations('ops.live');
  const c = useTranslations('common');
  const nav = useTranslations('ops.nav');
  const locale = useLocale() === 'de' ? 'de' : 'en';
  const [data, setData] = useState(initial);
  const [selected, setSelected] = useState<string | null>(null);
  const [chat, setChat] = useState<{ id: string; name: string } | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const reload = useCallback(() => {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => api<Live>('/api/ops/live').then(setData, () => {}), 300);
  }, []);

  useEffect(() => {
    const source = new EventSource('/api/ops/events');
    source.onmessage = reload;
    const poll = setInterval(reload, 30_000);
    return () => {
      source.close();
      clearInterval(poll);
      clearTimeout(timer.current);
    };
  }, [reload]);

  const ride = data.rides.find((r) => r.id === selected) ?? null;
  const vehicles: MapPoint[] = data.rides.flatMap((r) => (r.position ? [{ lat: r.position.lat, lng: r.position.lng, kind: 'vehicle' as const, label: r.driver ?? r.reference, heading: r.position.heading }] : []));
  const points: MapPoint[] = ride
    ? [
        { lat: ride.pickup.lat, lng: ride.pickup.lng, kind: 'pickup' },
        ...(ride.dropoff ? [{ lat: ride.dropoff.lat, lng: ride.dropoff.lng, kind: 'dropoff' as const }] : []),
        ...vehicles,
      ]
    : vehicles.length
      ? vehicles
      : data.rides.map((r) => ({ lat: r.pickup.lat, lng: r.pickup.lng, kind: 'pickup' as const, label: r.reference }));

  return (
    <>
      <PageTitle title={nav('live')} />
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <div className="min-w-0 space-y-4">
          <RouteMap points={points} styleUrl={mapStyleUrl} label={t('map')} className="aspect-[16/10] w-full border border-line" />
          <Panel title={t('rides')}>
            {data.rides.length === 0 && <Empty>{t('none')}</Empty>}
            <ul className="divide-y divide-line">
              {data.rides.map((r) => (
                <li key={r.id}>
                  <button type="button" aria-pressed={selected === r.id} onClick={() => setSelected(selected === r.id ? null : r.id)} className={`flex w-full flex-wrap items-center justify-between gap-3 px-2 py-3 text-left ${selected === r.id ? 'bg-mist' : ''}`}>
                    <span className="min-w-0 flex-1">
                      <span className="block font-medium">
                        {r.reference} · {r.passenger}
                      </span>
                      <span className="block truncate text-sm text-muted">
                        {r.pickup.address} → {r.dropoff?.address ?? '—'}
                      </span>
                      <span className="block text-sm text-muted">
                        {formatDateTime(r.pickupAt, locale)} · {r.driver ?? '—'} · {r.vehicle ?? '—'}
                      </span>
                    </span>
                    <span className="flex flex-col items-end gap-1">
                      <span className={`badge ${statusTone(r.status)}`}>{c(`rideStatus.${r.status as 'assigned'}`)}</span>
                      {r.delayMinutes >= 10 && <span className="badge badge-red">{t('late', { minutes: r.delayMinutes })}</span>}
                      {r.etaAt && <span className="text-xs text-muted">ETA {formatTime(r.etaAt, locale)}</span>}
                      <span className="text-xs text-muted">{r.position ? t('positionAge', { time: formatTime(r.position.recordedAt, locale) }) : t('noPosition')}</span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </Panel>
        </div>
        <Panel title={t('drivers')} className="h-fit">
          <ul className="divide-y divide-line">
            {data.drivers.map((d) => (
              <li key={d.id} className="flex items-center justify-between gap-3 py-2.5">
                <span className="flex items-center gap-2.5">
                  <span aria-hidden="true" className={`size-2 ${d.state === 'driving' ? 'bg-royal-500' : d.state === 'available' ? 'bg-ok' : 'bg-line'}`} />
                  <span>
                    <span className="block font-medium">{d.name}</span>
                    <span className="text-xs text-muted">{t(`state.${d.state}`)}</span>
                  </span>
                </span>
                <button type="button" className="btn btn-secondary btn-sm" onClick={() => setChat({ id: d.id, name: d.name })}>
                  {t('message')}
                  {d.unread > 0 && <span className="rounded-sm bg-royal-500 px-1.5 text-xs text-white">{d.unread}</span>}
                </button>
              </li>
            ))}
          </ul>
        </Panel>
      </div>
      <Drawer open={chat !== null} title={chat ? t('chatWith', { name: chat.name }) : ''} onClose={() => { setChat(null); reload(); }}>
        {chat && <Chat url={`/api/ops/drivers/${chat.id}/messages`} mine="staff" />}
      </Drawer>
    </>
  );
}

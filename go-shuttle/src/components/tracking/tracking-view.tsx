'use client';

import { useLocale, useTranslations } from 'next-intl';
import { useCallback, useEffect, useState } from 'react';
import type { trackRide } from '@/server/tracking';
import { formatDateTime, formatTime } from '@/shared/time';
import { api } from '../api';
import { RouteMap, type MapPoint } from '../map/route-map';
import { Icon } from '../ui/icon';

export type Tracking = Awaited<ReturnType<typeof trackRide>>;

export function TrackingView({ token, initial, mapStyleUrl }: { token: string; initial: Tracking; mapStyleUrl: string | null }) {
  const t = useTranslations('tracking');
  const c = useTranslations('common');
  const locale = useLocale() === 'de' ? 'de' : 'en';
  const [data, setData] = useState(initial);

  const reload = useCallback(() => {
    api<Tracking>(`/api/track/${token}`).then(setData, () => {});
  }, [token]);

  const live = data.state === 'ok';
  useEffect(() => {
    if (!live) return;
    const source = new EventSource(`/api/track/${token}/events`);
    source.onmessage = reload;
    const poll = setInterval(reload, 20_000);
    return () => {
      source.close();
      clearInterval(poll);
    };
  }, [live, token, reload]);

  if (data.state !== 'ok') {
    return (
      <p className="lead" role="status">
        {data.state === 'not_yet' ? t('notYet', { date: formatDateTime(data.opensAt, locale) }) : data.state === 'expired' ? t('expired') : t('invalid')}
      </p>
    );
  }
  const { ride } = data;
  const points: MapPoint[] = [
    { lat: ride.pickup.lat, lng: ride.pickup.lng, kind: 'pickup', label: t('pickup') },
    ...(ride.dropoff ? [{ lat: ride.dropoff.lat, lng: ride.dropoff.lng, kind: 'dropoff' as const }] : []),
    ...(ride.position ? [{ lat: ride.position.lat, lng: ride.position.lng, kind: 'vehicle' as const, label: t('car') }] : []),
  ];
  const facts: [string, string | null][] = [
    [t('driver'), ride.driverFirstName],
    [t('vehicle'), ride.vehicle],
    [t('plate'), ride.plate],
    [t('pickup'), `${formatDateTime(ride.pickupAt, locale)} · ${ride.pickup.address}`],
  ];
  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
      <div>
        <RouteMap points={points} styleUrl={mapStyleUrl} label={t('map')} className="aspect-square w-full sm:aspect-[16/10]" />
        <p className="mt-2 text-sm text-muted">{ride.position ? t('updated', { time: formatTime(ride.position.recordedAt, locale) }) : t('waitingForPosition')}</p>
      </div>
      <div>
        <p className="h2" role="status">
          {c(`rideStatus.${ride.status}`)}
        </p>
        {ride.etaAt && (
          <div className="mt-6 border-t border-navy-900 pt-3">
            <p className="text-muted">{t('eta')}</p>
            <p className="text-5xl font-medium tracking-tight">{formatTime(ride.etaAt, locale)}</p>
            <p className="text-xs text-muted">{t('etaNote')}</p>
          </div>
        )}
        {ride.delayMinutes >= 10 && ['assigned', 'accepted', 'en_route'].includes(ride.status) && <p className="mt-4 border-l-2 border-warn bg-warn/10 p-3 text-warn">{t('delay', { minutes: ride.delayMinutes })}</p>}
        <dl className="mt-6 border-t border-navy-900">
          {facts.filter(([, v]) => v).map(([k, v]) => (
            <div key={k} className="flex justify-between gap-6 border-b border-line py-3">
              <dt className="text-muted">{k}</dt>
              <dd className="text-right">{v}</dd>
            </div>
          ))}
        </dl>
        {ride.contactPhone && (
          <a className="btn btn-primary mt-6 w-full" href={`tel:${ride.contactPhone.replace(/\s/g, '')}`}>
            <Icon name="phone" size={18} /> {t('contact')}
          </a>
        )}
      </div>
    </div>
  );
}

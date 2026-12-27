'use client';

import { useLocale, useTranslations } from 'next-intl';
import { useCallback, useEffect, useRef, useState } from 'react';
import { formatTime } from '@/shared/time';
import { api, ApiClientError } from '../api';

const CONSENT = 'gs.driver.location';
const INTERVAL_MS = 10_000;
type Point = { lat: number; lng: number; accuracy: number | null; speed: number | null; heading: number | null; recordedAt: string };

/**
 * Sends the position only while this component is mounted – i.e. during an
 * active ride – and only after the driver agreed. Mobile browsers pause
 * geolocation in the background, so the screen is kept awake where supported.
 */
export function LocationSharing({ rideId }: { rideId: string }) {
  const t = useTranslations('driver.location');
  const errors = useTranslations('common.errors');
  const locale = useLocale() === 'de' ? 'de' : 'en';
  const [consent, setConsent] = useState(false);
  const [visible, setVisible] = useState(true);
  const [denied, setDenied] = useState(false);
  const [lastSent, setLastSent] = useState<Date | null>(null);
  const [queued, setQueued] = useState(0);
  const buffer = useRef<Point[]>([]);
  const lastPoint = useRef(0);

  useEffect(() => {
    setConsent(localStorage.getItem(CONSENT) === '1');
  }, []);

  const flush = useCallback(async () => {
    if (!buffer.current.length) return;
    const batch = buffer.current.slice(0, 100);
    try {
      await api(`/api/driver/rides/${rideId}`, { body: { action: 'positions', points: batch } });
      buffer.current = buffer.current.slice(batch.length);
      setLastSent(new Date());
    } catch (error) {
      // Offline: keep the most recent points. Refused (ride ended): discard.
      if (!(error instanceof ApiClientError && error.code === 'network')) buffer.current = [];
      else buffer.current = buffer.current.slice(-200);
    }
    setQueued(buffer.current.length);
  }, [rideId]);

  useEffect(() => {
    if (!consent || !('geolocation' in navigator)) return;
    let lock: { release: () => Promise<void> } | null = null;
    const wake = async () => {
      try {
        lock = await (navigator as Navigator & { wakeLock?: { request: (type: 'screen') => Promise<{ release: () => Promise<void> }> } }).wakeLock?.request('screen') ?? null;
      } catch {
        lock = null;
      }
    };
    const onVisibility = () => {
      setVisible(document.visibilityState === 'visible');
      if (document.visibilityState === 'visible') void wake();
    };
    void wake();
    document.addEventListener('visibilitychange', onVisibility);
    const watch = navigator.geolocation.watchPosition(
      (pos) => {
        setDenied(false);
        if (pos.timestamp - lastPoint.current < INTERVAL_MS) return;
        lastPoint.current = pos.timestamp;
        buffer.current.push({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          accuracy: pos.coords.accuracy ?? null,
          speed: pos.coords.speed ?? null,
          heading: pos.coords.heading != null && !Number.isNaN(pos.coords.heading) ? pos.coords.heading : null,
          recordedAt: new Date(pos.timestamp).toISOString(),
        });
        void flush();
      },
      (err) => err.code === err.PERMISSION_DENIED && setDenied(true),
      { enableHighAccuracy: true, maximumAge: 5000, timeout: 20_000 },
    );
    const timer = setInterval(() => void flush(), 30_000);
    return () => {
      navigator.geolocation.clearWatch(watch);
      clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisibility);
      void lock?.release().catch(() => {});
    };
  }, [consent, flush]);

  return (
    <section className="border border-navy-900 bg-white p-4" aria-label={t('title')}>
      <h2 className="font-medium">{t('title')}</h2>
      {!consent ? (
        <>
          <p className="mt-1 text-sm text-muted">{t('text')}</p>
          <button
            type="button"
            className="btn btn-dark mt-3 w-full"
            onClick={() => {
              localStorage.setItem(CONSENT, '1');
              setConsent(true);
            }}
          >
            {t('allow')}
          </button>
        </>
      ) : (
        <div className="mt-2 text-sm" role="status">
          <p className={`flex items-center gap-2 ${denied || !visible ? 'text-warn' : 'text-ok'}`}>
            <span aria-hidden="true" className={`size-2 ${denied || !visible ? 'bg-warn' : 'animate-pulse bg-ok'}`} />
            {denied ? errors('location_denied') : visible ? t('active') : t('paused')}
          </p>
          {lastSent && <p className="mt-1 text-muted">{t('last', { time: formatTime(lastSent, locale) })}</p>}
          {queued > 1 && <p className="text-warn">{t('queued', { count: queued })}</p>}
          <button
            type="button"
            className="mt-2 underline underline-offset-4"
            onClick={() => {
              localStorage.removeItem(CONSENT);
              setConsent(false);
            }}
          >
            {t('stop')}
          </button>
        </div>
      )}
    </section>
  );
}

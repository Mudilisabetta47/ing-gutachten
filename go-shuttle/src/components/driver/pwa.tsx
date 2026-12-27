'use client';

import { useLocale, useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';
import { useRouter } from '@/i18n/navigation';
import { api, ApiClientError } from '../api';

const QUEUE = 'gs.driver.queue';
type Queued = { url: string; body: unknown };

const readQueue = (): Queued[] => {
  try {
    return JSON.parse(localStorage.getItem(QUEUE) ?? '[]') as Queued[];
  } catch {
    return [];
  }
};
const writeQueue = (q: Queued[]) => localStorage.setItem(QUEUE, JSON.stringify(q.slice(-50)));

/** Sends now, or keeps the request until the connection returns. */
export async function sendOrQueue(url: string, body: unknown): Promise<'sent' | 'queued'> {
  try {
    await api(url, { body });
    return 'sent';
  } catch (error) {
    if (error instanceof ApiClientError && error.code === 'network') {
      writeQueue([...readQueue(), { url, body }]);
      window.dispatchEvent(new Event('gs:queued'));
      return 'queued';
    }
    throw error;
  }
}

async function flush() {
  let queue = readQueue();
  while (queue.length) {
    try {
      await api(queue[0]!.url, { body: queue[0]!.body });
    } catch (error) {
      if (error instanceof ApiClientError && error.code === 'network') return false;
      // The server refused it (e.g. status already advanced) – drop and continue.
    }
    queue = queue.slice(1);
    writeQueue(queue);
  }
  return true;
}

/** Registers the service worker, syncs queued actions and refreshes on dispatch events. */
export function DriverRuntime() {
  const t = useTranslations('driver');
  const locale = useLocale();
  const router = useRouter();
  const [offline, setOffline] = useState(false);

  useEffect(() => {
    if ('serviceWorker' in navigator && process.env.NODE_ENV === 'production') {
      navigator.serviceWorker.register('/sw.js', { scope: locale === 'de' ? '/driver' : `/${locale}/driver` }).catch(() => {});
    }
    const sync = async () => {
      setOffline(!navigator.onLine);
      if (navigator.onLine && readQueue().length && (await flush())) router.refresh();
    };
    void sync();
    window.addEventListener('online', sync);
    window.addEventListener('offline', sync);
    const source = new EventSource('/api/driver/events');
    source.onmessage = () => router.refresh();
    const retry = setInterval(sync, 20_000);
    return () => {
      window.removeEventListener('online', sync);
      window.removeEventListener('offline', sync);
      source.close();
      clearInterval(retry);
    };
  }, [locale, router]);

  return offline ? (
    <p role="status" className="bg-warn px-4 py-2 text-center text-sm text-white">
      {t('offline')}
    </p>
  ) : null;
}

'use client';

import { useTranslations } from 'next-intl';
import { statusTone } from '@/shared/status-tone';

export function StatusBadge({ kind, status }: { kind: 'booking' | 'payment' | 'ride'; status: string }) {
  const t = useTranslations('common');
  const key = `${kind}Status.${status}` as Parameters<typeof t>[0];
  return <span className={`badge ${statusTone(status)}`}>{t.has(key) ? t(key) : status}</span>;
}

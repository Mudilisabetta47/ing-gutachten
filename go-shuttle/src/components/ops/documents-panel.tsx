'use client';

import { useLocale, useTranslations } from 'next-intl';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { formatDate } from '@/shared/time';
import { api } from '../api';
import { Feedback } from '../app/feedback';
import { useErrorMessage } from '../ui/use-error';

type Doc = { id: string; kind: string; filename: string; validUntil: string | null; sizeBytes: number };
const KINDS = { driver: ['license', 'passenger_permit', 'medical', 'police_record', 'contract', 'other'], vehicle: ['insurance', 'registration', 'inspection', 'damage_photo', 'other'] } as const;

export function DocumentsPanel({ ownerType, ownerId }: { ownerType: 'vehicle' | 'driver'; ownerId: string }) {
  const t = useTranslations('ops.documents');
  const c = useTranslations('common');
  const locale = useLocale();
  const message = useErrorMessage();
  const [docs, setDocs] = useState<Doc[]>([]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    api<{ documents: Doc[] }>(`/api/ops/documents?ownerType=${ownerType}&ownerId=${ownerId}`).then((r) => setDocs(r.documents), (e) => setError(message(e)));
  }, [ownerType, ownerId, message]);
  useEffect(load, [load]);

  const upload = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    const data = new FormData(form);
    data.set('ownerType', ownerType);
    data.set('ownerId', ownerId);
    setBusy(true);
    setError('');
    try {
      await api('/api/ops/documents', { method: 'POST', body: data });
      form.reset();
      load();
    } catch (err) {
      setError(message(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="mt-8 border-t border-navy-900 pt-4">
      <h3 className="text-lg font-medium">{t('title')}</h3>
      <ul className="mt-2 divide-y divide-line">
        {docs.length === 0 && <li className="py-3 text-sm text-muted">{t('none')}</li>}
        {docs.map((d) => (
          <li key={d.id} className="flex items-center justify-between gap-3 py-3 text-sm">
            <span className="min-w-0">
              <span className="font-medium">{t(`kinds.${d.kind}` as 'kinds.other')}</span>
              <a href={`/api/ops/documents/${d.id}`} target="_blank" rel="noopener" className="block truncate text-royal-500 underline underline-offset-4">
                {d.filename}
              </a>
              {d.validUntil && <span className="text-muted">{t('validUntil')} {formatDate(d.validUntil, locale)}</span>}
            </span>
            <button
              type="button"
              className="btn btn-danger btn-sm"
              onClick={async () => {
                await api(`/api/ops/documents/${d.id}`, { method: 'DELETE' }).catch((e) => setError(message(e)));
                load();
              }}
            >
              {c('actions.delete')}
            </button>
          </li>
        ))}
      </ul>
      <form onSubmit={upload} className="mt-3 grid gap-3 sm:grid-cols-2">
        <label>
          <span className="label">{t('kind')}</span>
          <select name="kind" className="input">
            {KINDS[ownerType].map((k) => (
              <option key={k} value={k}>
                {t(`kinds.${k}`)}
              </option>
            ))}
          </select>
        </label>
        <label>
          <span className="label">{t('validUntil')}</span>
          <input type="date" name="validUntil" className="input" />
        </label>
        <label className="sm:col-span-2">
          <span className="label">{t('file')}</span>
          <input type="file" name="file" required accept=".pdf,image/jpeg,image/png,image/webp" className="input py-2.5" />
        </label>
        <button className="btn btn-secondary sm:col-span-2" disabled={busy}>
          {t('upload')}
        </button>
      </form>
      <Feedback error={error} />
    </section>
  );
}

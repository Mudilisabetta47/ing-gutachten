'use client';

import { useTranslations } from 'next-intl';
import { useState, type FormEvent } from 'react';
import { useRouter } from '@/i18n/navigation';
import { api } from '../api';
import { Feedback } from '../app/feedback';
import { useErrorMessage } from '../ui/use-error';

/** The photograph of a vehicle class as it appears on the website. */
export function PhotoPanel({ classId, url }: { classId: string; url: string | null }) {
  const t = useTranslations('ops.photo');
  const c = useTranslations('common.actions');
  const router = useRouter();
  const message = useErrorMessage();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const run = async (task: () => Promise<unknown>) => {
    setBusy(true);
    setError('');
    try {
      await task();
      router.refresh();
    } catch (err) {
      setError(message(err));
    } finally {
      setBusy(false);
    }
  };

  const upload = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    void run(async () => {
      await api(`/api/ops/vehicle-classes/${classId}/image`, { method: 'POST', body: new FormData(form) });
      form.reset();
    });
  };

  return (
    <section className="mt-8 border-t border-navy-900 pt-4">
      <h3 className="text-lg font-medium">{t('title')}</h3>
      {url && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={url} alt="" className="mt-3 aspect-[3/2] w-full object-cover" />
      )}
      <p className="mt-2 text-sm text-muted">{t('hint')}</p>
      <form onSubmit={upload} className="mt-3 flex flex-wrap items-end gap-3">
        <label className="flex-1">
          <span className="label">{t('file')}</span>
          <input type="file" name="file" required accept="image/jpeg,image/png,image/webp" className="input py-2.5" />
        </label>
        <button className="btn btn-secondary" disabled={busy}>
          {t('upload')}
        </button>
        {url?.startsWith('/api/media/') && (
          <button type="button" className="btn btn-danger" disabled={busy} onClick={() => void run(() => api(`/api/ops/vehicle-classes/${classId}/image`, { method: 'DELETE' }))}>
            {c('delete')}
          </button>
        )}
      </form>
      <Feedback error={error} />
    </section>
  );
}

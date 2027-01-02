'use client';

import { useLocale, useTranslations } from 'next-intl';
import { useState, type FormEvent } from 'react';
import { formatMoney } from '@/shared/money';
import { formatDateTime } from '@/shared/time';
import { api } from '../api';
import { Feedback } from '../app/feedback';
import { useAction } from '../app/use-action';
import { Empty, Panel } from '../app/ui';

const cents = (v: string) => Math.round(Number(v.replace(',', '.')) * 100);

export type AdjustmentRow = { id: string; kind: 'waiting' | 'manual' | 'change'; deltaCents: number; oldGrossCents: number | null; newGrossCents: number | null; reason: string; status: 'pending' | 'applied' | 'waived'; createdAt: string };

export type ChangeRow = { id: string; createdAt: string; message: string | null; rows: { label: string; before: string; after: string }[]; grossCents: number | null };

const useBookingAction = (id: string) => {
  const t = useTranslations('ops.bookings');
  const action = useAction();
  const post = (body: object) => action.run(() => api(`/api/ops/bookings/${id}`, { body }), t('done'));
  return { ...action, post };
};

/** A customer's wish to change the ride: old next to new, then accept or decline. */
export function ChangeRequestPanel({ id, request, currentGrossCents }: { id: string; request: ChangeRow; currentGrossCents: number | null }) {
  const t = useTranslations('ops.change');
  const locale = useLocale() === 'de' ? 'de' : 'en';
  const { busy, error, notice, post } = useBookingAction(id);
  const [price, setPrice] = useState(request.grossCents != null ? (request.grossCents / 100).toFixed(2) : '');
  const [response, setResponse] = useState('');
  const decide = (approve: boolean) => void post({ action: 'change', requestId: request.id, approve, response, grossCents: approve && price ? cents(price) : null });
  return (
    <Panel title={t('title')} className="border-2 !border-warn">
      <p className="text-sm text-muted">{formatDateTime(request.createdAt, locale)}</p>
      {request.message && <p className="mt-2 border-l-2 border-line pl-3">{request.message}</p>}
      <table className="table mt-3">
        <thead>
          <tr>
            <th />
            <th>{t('before')}</th>
            <th>{t('after')}</th>
          </tr>
        </thead>
        <tbody>
          {request.rows.map((r) => (
            <tr key={r.label}>
              <th scope="row">{r.label}</th>
              <td className="text-muted">{r.before}</td>
              <td className={r.before !== r.after ? 'font-medium' : ''}>{r.after}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <label>
          <span className="label">{t('price')}</span>
          <input className="input" inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value)} />
          {currentGrossCents != null && <span className="hint">{t('current', { price: formatMoney(currentGrossCents, locale) })}</span>}
        </label>
        <label>
          <span className="label">{t('response')}</span>
          <input className="input" maxLength={500} value={response} onChange={(e) => setResponse(e.target.value)} />
        </label>
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" className="btn btn-primary" disabled={busy} onClick={() => decide(true)}>
          {t('approve')}
        </button>
        <button type="button" className="btn btn-secondary" disabled={busy} onClick={() => decide(false)}>
          {t('reject')}
        </button>
      </div>
      <Feedback error={error} notice={notice} />
    </Panel>
  );
}

/** Price history with reasons, open waiting-time charges and manual corrections. */
export function PriceHistory({ id, rows, grossCents, editable }: { id: string; rows: AdjustmentRow[]; grossCents: number | null; editable: boolean }) {
  const t = useTranslations('ops.price');
  const locale = useLocale() === 'de' ? 'de' : 'en';
  const { busy, error, notice, post } = useBookingAction(id);
  const [price, setPrice] = useState('');
  const [reason, setReason] = useState('');
  const submit = (e: FormEvent) => {
    e.preventDefault();
    void post({ action: 'adjustPrice', grossCents: cents(price), reason }).then((ok) => {
      if (ok) {
        setPrice('');
        setReason('');
      }
    });
  };
  return (
    <Panel title={t('title')}>
      {rows.length === 0 ? (
        <Empty>{t('none')}</Empty>
      ) : (
        <ul className="divide-y divide-line text-sm">
          {rows.map((a) => (
            <li key={a.id} className={`py-2.5 ${a.status === 'pending' ? 'border-l-2 border-warn pl-3' : ''}`}>
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <span className="font-medium">
                  {t(`kind.${a.kind}`)} {a.deltaCents > 0 ? '+' : ''}
                  {formatMoney(a.deltaCents, locale)}
                </span>
                <span className={`badge ${a.status === 'pending' ? 'badge-amber' : a.status === 'applied' ? 'badge-green' : 'badge-neutral'}`}>{t(`status.${a.status}`)}</span>
              </div>
              <p className="text-muted">
                {a.reason} · {formatDateTime(a.createdAt, locale)}
                {a.oldGrossCents != null && a.newGrossCents != null && ` · ${formatMoney(a.oldGrossCents, locale)} → ${formatMoney(a.newGrossCents, locale)}`}
              </p>
              {a.status === 'pending' && (
                <div className="mt-2 flex gap-2">
                  <button type="button" className="btn btn-primary btn-sm" disabled={busy} onClick={() => void post({ action: 'adjustment', adjustmentId: a.id, apply: true })}>
                    {t('bill')}
                  </button>
                  <button type="button" className="btn btn-secondary btn-sm" disabled={busy} onClick={() => void post({ action: 'adjustment', adjustmentId: a.id, apply: false })}>
                    {t('waive')}
                  </button>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
      {editable && grossCents != null && (
        <form onSubmit={submit} className="mt-4 grid gap-3 border-t border-line pt-4 sm:grid-cols-[10rem_1fr_auto] sm:items-end">
          <label>
            <span className="label">{t('newTotal')}</span>
            <input className="input" inputMode="decimal" required value={price} placeholder={(grossCents / 100).toFixed(2)} onChange={(e) => setPrice(e.target.value)} />
          </label>
          <label>
            <span className="label">{t('reason')}</span>
            <input className="input" required minLength={3} maxLength={300} value={reason} onChange={(e) => setReason(e.target.value)} />
          </label>
          <button className="btn btn-secondary" disabled={busy || !(cents(price) >= 0)}>
            {t('change')}
          </button>
        </form>
      )}
      <Feedback error={error} notice={notice} />
    </Panel>
  );
}

export function BookingNotes({ id, notes }: { id: string; notes: { id: string; body: string; createdAt: string; author: string }[] }) {
  const t = useTranslations('ops.notes');
  const locale = useLocale() === 'de' ? 'de' : 'en';
  const { busy, error, post } = useBookingAction(id);
  const [body, setBody] = useState('');
  return (
    <Panel title={t('title')}>
      <ul className="space-y-2 text-sm">
        {notes.map((n) => (
          <li key={n.id} className="border-l-2 border-line pl-3">
            <p className="whitespace-pre-line">{n.body}</p>
            <p className="text-xs text-muted">
              {n.author} · {formatDateTime(n.createdAt, locale)}
            </p>
          </li>
        ))}
      </ul>
      <form
        className="mt-3 flex flex-col gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          void post({ action: 'note', body }).then((ok) => ok && setBody(''));
        }}
      >
        <label>
          <span className="sr-only">{t('placeholder')}</span>
          <textarea className="input !min-h-20" required maxLength={2000} placeholder={t('placeholder')} value={body} onChange={(e) => setBody(e.target.value)} />
        </label>
        <button className="btn btn-secondary btn-sm self-start" disabled={busy}>
          {t('add')}
        </button>
      </form>
      <Feedback error={error} />
    </Panel>
  );
}

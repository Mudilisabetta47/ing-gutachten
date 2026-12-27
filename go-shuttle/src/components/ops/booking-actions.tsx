'use client';

import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { api } from '../api';
import { Feedback } from '../app/feedback';
import { useAction } from '../app/use-action';
import { Panel } from '../app/ui';

const cents = (v: string) => Math.round(Number(v.replace(',', '.')) * 100);

export function BookingActions({ id, status, paymentStatus, grossCents, suggestedFeeCents, canRecordPayment, onlinePayments }: { id: string; status: string; paymentStatus: string; grossCents: number | null; suggestedFeeCents: number; canRecordPayment: boolean; onlinePayments: boolean }) {
  const t = useTranslations('ops.bookings');
  const c = useTranslations('common.actions');
  const { busy, error, notice, run } = useAction();
  const [offer, setOffer] = useState(grossCents ? (grossCents / 100).toFixed(2) : '');
  const [fee, setFee] = useState((suggestedFeeCents / 100).toFixed(2));
  const [note, setNote] = useState('');
  const [link, setLink] = useState('');
  const post = (body: object, success = t('done')) => run(() => api(`/api/ops/bookings/${id}`, { body }), success);

  const canOffer = status === 'quote_requested' || (status === 'pending_payment' && paymentStatus !== 'paid');
  const canPay = status === 'pending_payment' && grossCents != null;
  const canCancel = !['cancelled', 'rejected'].includes(status);
  if (!canOffer && !canPay && !canCancel) return null;

  return (
    <Panel className="space-y-5">
      {canOffer && (
        <form className="flex flex-wrap items-end gap-2" onSubmit={(e) => { e.preventDefault(); void post({ action: 'offer', grossCents: cents(offer) }); }}>
          <label className="flex-1">
            <span className="label">{t('offerAmount')}</span>
            <input className="input" inputMode="decimal" required value={offer} onChange={(e) => setOffer(e.target.value)} />
          </label>
          <button className="btn btn-primary" disabled={busy || !(cents(offer) > 0)}>
            {t('offer')}
          </button>
        </form>
      )}
      {canPay && onlinePayments && (
        <div>
          <button type="button" className="btn btn-secondary" disabled={busy} onClick={() => void run(async () => setLink((await api<{ url: string }>(`/api/ops/bookings/${id}`, { body: { action: 'paymentLink' } })).url))}>
            {t('paymentLink')}
          </button>
          {link && (
            <p className="mt-2 break-all bg-mist p-2 text-xs">
              {link}{' '}
              <button type="button" className="underline" onClick={() => void navigator.clipboard.writeText(link)}>
                {c('copy')}
              </button>
            </p>
          )}
        </div>
      )}
      {canPay && canRecordPayment && (
        <form className="flex flex-wrap items-end gap-2" onSubmit={(e) => { e.preventDefault(); void post({ action: 'manualPayment', note }); }}>
          <label className="flex-1">
            <span className="label">{t('paymentNote')}</span>
            <input className="input" required minLength={3} value={note} onChange={(e) => setNote(e.target.value)} />
          </label>
          <button className="btn btn-secondary" disabled={busy}>
            {t('manualPayment')}
          </button>
        </form>
      )}
      {canCancel && (
        <form className="flex flex-wrap items-end gap-2" onSubmit={(e) => { e.preventDefault(); if (window.confirm(`${t('cancel')}?`)) void post({ action: 'cancel', feeCents: cents(fee) || 0 }); }}>
          <label className="flex-1">
            <span className="label">{t('fee')}</span>
            <input className="input" inputMode="decimal" value={fee} onChange={(e) => setFee(e.target.value)} />
          </label>
          <button className="btn btn-danger" disabled={busy}>
            {t('cancel')}
          </button>
        </form>
      )}
      <Feedback error={error} notice={notice} />
    </Panel>
  );
}

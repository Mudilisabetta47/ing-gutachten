'use client';

import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { api } from '../api';
import { Feedback } from '../app/feedback';
import { useAction } from '../app/use-action';
import { Panel } from '../app/ui';

export function StatementButton({ defaultMonth }: { defaultMonth: string }) {
  const t = useTranslations('ops.invoices');
  const { busy, error, notice, run } = useAction();
  const [month, setMonth] = useState(defaultMonth);
  const [created, setCreated] = useState<number | null>(null);
  return (
    <form
      className="flex flex-wrap items-end gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        void run(async () => setCreated((await api<{ created: number }>('/api/ops/invoices', { body: { action: 'statements', month } })).created));
      }}
    >
      <label>
        <span className="label">{t('month')}</span>
        <input type="month" className="input" required value={month} onChange={(e) => setMonth(e.target.value)} />
      </label>
      <button className="btn btn-primary" disabled={busy}>
        {t('statements')}
      </button>
      <Feedback error={error} notice={notice || (created != null ? t('created', { count: created }) : '')} />
    </form>
  );
}

export function MarkPaidButton({ id }: { id: string }) {
  const t = useTranslations('ops.invoices');
  const { busy, error, run } = useAction();
  return (
    <>
      <button type="button" className="btn btn-secondary btn-sm" disabled={busy} onClick={() => void run(() => api('/api/ops/invoices', { body: { action: 'paid', id } }))}>
        {t('markPaid')}
      </button>
      <Feedback error={error} />
    </>
  );
}

export function TicketReply({ id }: { id: string }) {
  const t = useTranslations('ops.support');
  const c = useTranslations('common.actions');
  const { busy, error, run } = useAction();
  const [message, setMessage] = useState('');
  return (
    <div className="mt-4 space-y-3">
      <label className="block">
        <span className="label">{t('reply')}</span>
        <textarea className="input" value={message} onChange={(e) => setMessage(e.target.value)} />
      </label>
      <div className="flex gap-2">
        <button
          type="button"
          className="btn btn-primary"
          disabled={busy || !message.trim()}
          onClick={() => void run(async () => { await api(`/api/ops/tickets/${id}`, { body: { message } }); setMessage(''); })}
        >
          {c('send')}
        </button>
        <button type="button" className="btn btn-secondary" disabled={busy} onClick={() => void run(() => api(`/api/ops/tickets/${id}`, { body: { close: true } }))}>
          {t('close')}
        </button>
      </div>
      <Feedback error={error} />
    </div>
  );
}

export function StaffSecurity({ staff }: { staff: { id: string; name: string; enabled: boolean }[] }) {
  const t = useTranslations('ops.users');
  const { busy, error, notice, run } = useAction();
  return (
    <Panel title={t('reset2fa')}>
      <ul className="divide-y divide-line">
        {staff.map((s) => (
          <li key={s.id} className="flex items-center justify-between gap-3 py-2.5">
            <span>{s.name}</span>
            <button type="button" className="btn btn-secondary btn-sm" disabled={busy || !s.enabled} onClick={() => window.confirm(`${t('reset2fa')}: ${s.name}?`) && void run(() => api(`/api/ops/staff/${s.id}`, { method: 'DELETE' }), t('reset2faDone'))}>
              {t('reset2fa')}
            </button>
          </li>
        ))}
      </ul>
      <Feedback error={error} notice={notice} />
    </Panel>
  );
}

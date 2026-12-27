'use client';

import { useLocale, useTranslations } from 'next-intl';
import { useState, type FormEvent } from 'react';
import type { GeoPoint } from '@/server/db/schema';
import { api } from '../api';
import { Feedback } from '../app/feedback';
import { useAction } from '../app/use-action';
import { AddressInput } from '../booking/address-input';
import { saveDraft } from '../booking/draft';
import { useRouter } from '@/i18n/navigation';

const form = (e: FormEvent<HTMLFormElement>) => {
  e.preventDefault();
  return Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
};

export function AddressBook({ items }: { items: { id: string; label: string; address: string; lat: number; lng: number }[] }) {
  const t = useTranslations('account');
  const c = useTranslations('common');
  const router = useRouter();
  const { busy, error, run } = useAction();
  const [point, setPoint] = useState<GeoPoint | null>(null);
  const [label, setLabel] = useState('');
  return (
    <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
      <ul className="panel divide-y divide-line">
        {items.length === 0 && <li className="p-5 text-sm text-muted">{c('state.empty')}</li>}
        {items.map((a) => (
          <li key={a.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
            <div>
              <p className="font-medium">{a.label}</p>
              <p className="text-sm text-muted">{a.address}</p>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => {
                  saveDraft({ pickup: { address: a.address, lat: a.lat, lng: a.lng } });
                  router.push('/booking');
                }}
              >
                {t('useForBooking')}
              </button>
              <button type="button" className="btn btn-danger btn-sm" disabled={busy} onClick={() => void run(() => api('/api/account/addresses', { method: 'DELETE', body: { id: a.id } }))}>
                {c('actions.delete')}
              </button>
            </div>
          </li>
        ))}
      </ul>
      <form
        className="panel space-y-4 p-5"
        onSubmit={(e) => {
          e.preventDefault();
          if (!point) return;
          void run(async () => {
            await api('/api/account/addresses', { body: { label, point } });
            setLabel('');
            setPoint(null);
          });
        }}
      >
        <label className="block">
          <span className="label">{t('addressLabel')}</span>
          <input className="input" required maxLength={60} value={label} placeholder={t('addressHint')} onChange={(e) => setLabel(e.target.value)} />
        </label>
        <AddressInput label={t('address')} value={point} onChange={setPoint} />
        <Feedback error={error} />
        <button className="btn btn-primary" disabled={busy || !point || !label}>
          {c('actions.save')}
        </button>
      </form>
    </div>
  );
}

export function ProfileForms({ user }: { user: { firstName: string; lastName: string; phone: string; locale: string; email: string } }) {
  const t = useTranslations('account');
  const c = useTranslations('common');
  const profile = useAction();
  const password = useAction();
  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <form
        className="panel grid content-start gap-4 p-5 sm:grid-cols-2"
        onSubmit={(e) => {
          const data = form(e);
          void profile.run(() => api('/api/account/profile', { method: 'PATCH', body: data }), t('profileSaved'));
        }}
      >
        <p className="text-sm text-muted sm:col-span-2">{user.email}</p>
        <label>
          <span className="label">{c('fields.firstName')}</span>
          <input name="firstName" className="input" required defaultValue={user.firstName} />
        </label>
        <label>
          <span className="label">{c('fields.lastName')}</span>
          <input name="lastName" className="input" required defaultValue={user.lastName} />
        </label>
        <label>
          <span className="label">{c('fields.phone')}</span>
          <input name="phone" type="tel" className="input" defaultValue={user.phone} />
        </label>
        <label>
          <span className="label">{t('language')}</span>
          <select name="locale" className="input" defaultValue={user.locale}>
            <option value="de">Deutsch</option>
            <option value="en">English</option>
          </select>
        </label>
        <div className="sm:col-span-2">
          <button className="btn btn-primary" disabled={profile.busy}>
            {c('actions.save')}
          </button>
          <Feedback error={profile.error} notice={profile.notice} />
        </div>
      </form>
      <form
        className="panel space-y-4 p-5"
        onSubmit={(e) => {
          const data = form(e);
          const target = e.currentTarget;
          void password.run(async () => {
            await api('/api/account/profile', { method: 'POST', body: data });
            target.reset();
          }, t('passwordSaved'));
        }}
      >
        <h2 className="text-lg font-medium">{t('changePassword')}</h2>
        <label className="block">
          <span className="label">{c('fields.currentPassword')}</span>
          <input name="current" type="password" className="input" autoComplete="current-password" required />
        </label>
        <label className="block">
          <span className="label">{c('fields.newPassword')}</span>
          <input name="next" type="password" className="input" autoComplete="new-password" required minLength={10} />
          <span className="hint block">{c('fields.passwordHint')}</span>
        </label>
        <button className="btn btn-secondary" disabled={password.busy}>
          {c('actions.save')}
        </button>
        <Feedback error={password.error} notice={password.notice} />
      </form>
    </div>
  );
}

export function BillingPortalButton() {
  const t = useTranslations('account');
  const locale = useLocale();
  const { busy, error, run } = useAction();
  return (
    <>
      <button
        type="button"
        className="btn btn-primary"
        disabled={busy}
        onClick={() =>
          void run(async () => {
            const { url } = await api<{ url: string }>('/api/account/billing-portal', { body: { locale } });
            window.location.assign(url);
          })
        }
      >
        {t('paymentManage')}
      </button>
      <Feedback error={error} />
    </>
  );
}

export function SupportForms({ tickets }: { tickets: { id: string; subject: string; status: string; messages: { id: string; body: string; fromStaff: boolean; at: string }[] }[] }) {
  const t = useTranslations('account');
  const c = useTranslations('common');
  const locale = useLocale();
  const { busy, error, notice, run } = useAction();
  return (
    <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
      <div className="space-y-4">
        {tickets.length === 0 && <p className="panel p-5 text-sm text-muted">{c('state.empty')}</p>}
        {tickets.map((ticket) => (
          <details key={ticket.id} className="panel p-4" open={tickets.length === 1}>
            <summary className="flex cursor-pointer items-center justify-between gap-3">
              <span className="font-medium">{ticket.subject}</span>
              <span className="badge badge-neutral">{t(`ticketStatus.${ticket.status as 'open'}`)}</span>
            </summary>
            <ul className="mt-3 space-y-2">
              {ticket.messages.map((m) => (
                <li key={m.id} className={`max-w-[85%] p-3 text-sm ${m.fromStaff ? 'bg-mist' : 'ml-auto bg-royal-50'}`}>
                  <p className="mb-1 text-xs text-muted">
                    {m.fromStaff ? t('team') : t('you')} · {m.at}
                  </p>
                  <p className="whitespace-pre-line">{m.body}</p>
                </li>
              ))}
            </ul>
            <form
              className="mt-3 flex gap-2"
              onSubmit={(e) => {
                const data = form(e);
                const target = e.currentTarget;
                void run(async () => {
                  await api('/api/account/support', { body: { ticketId: ticket.id, message: data.message } });
                  target.reset();
                });
              }}
            >
              <input name="message" className="input" required minLength={2} aria-label={t('reply')} placeholder={t('reply')} />
              <button className="btn btn-dark" disabled={busy}>
                {c('actions.send')}
              </button>
            </form>
          </details>
        ))}
      </div>
      <form
        className="panel h-fit space-y-4 p-5"
        onSubmit={(e) => {
          const data = form(e);
          const target = e.currentTarget;
          void run(async () => {
            await api('/api/account/support', { body: { ...data, locale } });
            target.reset();
          }, c('state.saved'));
        }}
      >
        <h2 className="text-lg font-medium">{t('newTicket')}</h2>
        <label className="block">
          <span className="label">{c('fields.subject')}</span>
          <input name="subject" className="input" required minLength={2} />
        </label>
        <label className="block">
          <span className="label">{c('fields.message')}</span>
          <textarea name="message" className="input" required minLength={5} />
        </label>
        <button className="btn btn-primary" disabled={busy}>
          {c('actions.send')}
        </button>
        <Feedback error={error} notice={notice} />
      </form>
    </div>
  );
}

'use client';

import { useLocale, useTranslations } from 'next-intl';
import { useState, type FormEvent } from 'react';
import { api } from '../api';
import { useErrorMessage } from '../ui/use-error';

export function ContactForm({ subject = '' }: { subject?: string }) {
  const t = useTranslations('site.contact');
  const f = useTranslations('common.fields');
  const a = useTranslations('common.actions');
  const locale = useLocale();
  const message = useErrorMessage();
  const [state, setState] = useState<'idle' | 'sending' | 'done'>('idle');
  const [error, setError] = useState('');

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(e.currentTarget));
    setState('sending');
    setError('');
    try {
      await api('/api/contact', { body: { ...data, locale } });
      setState('done');
    } catch (err) {
      setError(message(err));
      setState('idle');
    }
  };

  if (state === 'done') {
    return (
      <p role="status" className="rounded-lg border border-ok/30 bg-ok/10 p-6 font-bold text-ok">
        {t('success')}
      </p>
    );
  }

  return (
    <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
      <label className="block">
        <span className="label">{f('name')}</span>
        <input name="name" className="input" required maxLength={120} autoComplete="name" />
      </label>
      <label className="block">
        <span className="label">{f('email')}</span>
        <input name="email" type="email" className="input" required maxLength={200} autoComplete="email" />
      </label>
      <label className="block sm:col-span-2">
        <span className="label">{f('subject')}</span>
        <input name="subject" className="input" required maxLength={160} defaultValue={subject} />
      </label>
      <label className="block sm:col-span-2">
        <span className="label">{f('message')}</span>
        <textarea name="message" className="input" required minLength={5} maxLength={4000} />
      </label>
      {/* Honeypot: hidden from people, filled by naive bots. */}
      <input type="text" name="website" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden="true" />
      <p className="text-xs text-muted sm:col-span-2">{t('privacy')}</p>
      {error && (
        <p role="alert" className="field-error sm:col-span-2">
          {error}
        </p>
      )}
      <div className="sm:col-span-2">
        <button type="submit" className="btn btn-primary" disabled={state === 'sending'}>
          {a('send')}
        </button>
      </div>
    </form>
  );
}

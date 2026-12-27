'use client';

import { useLocale, useTranslations } from 'next-intl';
import { useEffect, useState, type FormEvent } from 'react';
import { Link, useRouter } from '@/i18n/navigation';
import { api } from '../api';
import { useErrorMessage } from '../ui/use-error';
import { Feedback } from './feedback';

type Fields = Record<string, string>;

function useForm(url: string, onDone: (result: Record<string, unknown>) => void, extra: Fields = {}) {
  const message = useErrorMessage();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(e.currentTarget)) as Fields;
    setBusy(true);
    setError('');
    try {
      onDone(await api<Record<string, unknown>>(url, { body: { ...data, ...extra } }));
    } catch (err) {
      setError(message(err));
    } finally {
      setBusy(false);
    }
  };
  return { busy, error, submit };
}

function Input({ name, label, type = 'text', autoComplete, required = true, hint }: { name: string; label: string; type?: string; autoComplete?: string; required?: boolean; hint?: string }) {
  return (
    <label className="block">
      <span className="label">{label}</span>
      <input name={name} type={type} className="input" autoComplete={autoComplete} required={required} />
      {hint && <span className="hint block">{hint}</span>}
    </label>
  );
}

const Done = ({ text }: { text: string }) => (
  <p role="status" className="border-l-2 border-ok bg-ok/10 p-4 text-ok">
    {text}
  </p>
);

export function LoginForm() {
  const t = useTranslations('auth');
  const c = useTranslations('common');
  const router = useRouter();
  const { busy, error, submit } = useForm('/api/auth/login', (result) => {
    router.push(result.factor ? '/auth/two-factor' : (result.home as '/account'));
    router.refresh();
  });
  return (
    <form onSubmit={submit} className="space-y-4">
      <Input name="email" type="email" label={c('fields.email')} autoComplete="username" />
      <Input name="password" type="password" label={c('fields.password')} autoComplete="current-password" />
      <Feedback error={error} />
      <button className="btn btn-primary w-full" disabled={busy}>
        {c('actions.signIn')}
      </button>
      <div className="flex flex-wrap justify-between gap-3 text-sm">
        <Link href="/auth/forgot" className="underline underline-offset-4">
          {t('forgot')}
        </Link>
        <Link href="/auth/register" className="underline underline-offset-4">
          {c('actions.register')}
        </Link>
        <Link href="/auth/register-business" className="underline underline-offset-4">
          {t('business')}
        </Link>
      </div>
    </form>
  );
}

export function RegisterForm() {
  const t = useTranslations('auth');
  const c = useTranslations('common');
  const locale = useLocale();
  const [done, setDone] = useState(false);
  const { busy, error, submit } = useForm('/api/auth/register', () => setDone(true), { locale });
  if (done) return <Done text={t('registerDone')} />;
  return (
    <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
      <Input name="firstName" label={c('fields.firstName')} autoComplete="given-name" />
      <Input name="lastName" label={c('fields.lastName')} autoComplete="family-name" />
      <div className="sm:col-span-2">
        <Input name="email" type="email" label={c('fields.email')} autoComplete="email" />
      </div>
      <div className="sm:col-span-2">
        <Input name="password" type="password" label={c('fields.password')} autoComplete="new-password" hint={c('fields.passwordHint')} />
      </div>
      <div className="sm:col-span-2">
        <Feedback error={error} />
        <button className="btn btn-primary mt-3 w-full" disabled={busy}>
          {c('actions.register')}
        </button>
        <p className="mt-4 text-sm">
          {t('hasAccount')}{' '}
          <Link href="/auth/login" className="underline underline-offset-4">
            {c('actions.signIn')}
          </Link>
        </p>
      </div>
    </form>
  );
}

export function RegisterBusinessForm() {
  const t = useTranslations('auth');
  const c = useTranslations('common');
  const locale = useLocale();
  const [done, setDone] = useState(false);
  const { busy, error, submit } = useForm('/api/auth/register-business', () => setDone(true), { locale });
  if (done) return <Done text={t('registerDone')} />;
  return (
    <form onSubmit={submit} className="grid gap-4 sm:grid-cols-6">
      <div className="sm:col-span-4">
        <Input name="companyName" label={t('companyName')} autoComplete="organization" />
      </div>
      <label className="block sm:col-span-2">
        <span className="label">{t('companyType')}</span>
        <select name="type" className="input">
          {(['company', 'hotel', 'organizer', 'agency'] as const).map((k) => (
            <option key={k} value={k}>
              {t(`types.${k}`)}
            </option>
          ))}
        </select>
      </label>
      <div className="sm:col-span-6">
        <Input name="street" label={c('fields.street')} autoComplete="street-address" />
      </div>
      <div className="sm:col-span-2">
        <Input name="zip" label={c('fields.zip')} autoComplete="postal-code" />
      </div>
      <div className="sm:col-span-4">
        <Input name="city" label={c('fields.city')} autoComplete="address-level2" />
      </div>
      <div className="sm:col-span-6">
        <Input name="vatId" label={c('fields.vatId')} required={false} />
      </div>
      <div className="sm:col-span-3">
        <Input name="firstName" label={c('fields.firstName')} autoComplete="given-name" />
      </div>
      <div className="sm:col-span-3">
        <Input name="lastName" label={c('fields.lastName')} autoComplete="family-name" />
      </div>
      <div className="sm:col-span-3">
        <Input name="email" type="email" label={c('fields.email')} autoComplete="email" />
      </div>
      <div className="sm:col-span-3">
        <Input name="phone" type="tel" label={c('fields.phone')} autoComplete="tel" />
      </div>
      <div className="sm:col-span-6">
        <Input name="password" type="password" label={c('fields.password')} autoComplete="new-password" hint={c('fields.passwordHint')} />
        <Feedback error={error} />
        <button className="btn btn-primary mt-5 w-full" disabled={busy}>
          {t('registerBusiness')}
        </button>
      </div>
    </form>
  );
}

export function ForgotForm() {
  const t = useTranslations('auth');
  const c = useTranslations('common');
  const [done, setDone] = useState(false);
  const { busy, error, submit } = useForm('/api/auth/forgot', () => setDone(true));
  if (done) return <Done text={t('forgotDone')} />;
  return (
    <form onSubmit={submit} className="space-y-4">
      <Input name="email" type="email" label={c('fields.email')} autoComplete="email" />
      <Feedback error={error} />
      <button className="btn btn-primary w-full" disabled={busy}>
        {c('actions.send')}
      </button>
    </form>
  );
}

export function ResetForm({ token }: { token: string }) {
  const t = useTranslations('auth');
  const c = useTranslations('common');
  const [done, setDone] = useState(false);
  const { busy, error, submit } = useForm('/api/auth/reset', () => setDone(true), { token });
  if (done)
    return (
      <>
        <Done text={t('resetDone')} />
        <Link href="/auth/login" className="btn btn-primary mt-4 w-full">
          {c('actions.signIn')}
        </Link>
      </>
    );
  return (
    <form onSubmit={submit} className="space-y-4">
      <Input name="password" type="password" label={c('fields.newPassword')} autoComplete="new-password" hint={c('fields.passwordHint')} />
      <Feedback error={error} />
      <button className="btn btn-primary w-full" disabled={busy}>
        {c('actions.save')}
      </button>
    </form>
  );
}

/** Verification happens on a button press so that mail scanners cannot consume the link. */
export function VerifyForm({ token }: { token: string }) {
  const t = useTranslations('auth');
  const [done, setDone] = useState(false);
  const { busy, error, submit } = useForm('/api/auth/verify', () => setDone(true), { token });
  if (done) return <Done text={t('verifyDone')} />;
  return (
    <form onSubmit={submit}>
      <Feedback error={error} />
      <button className="btn btn-primary w-full" disabled={busy}>
        {t('verify')}
      </button>
    </form>
  );
}

export function TwoFactorForm({ enroll, home }: { enroll: boolean; home: '/ops' | '/account' | '/business' | '/driver' }) {
  const t = useTranslations('auth');
  const c = useTranslations('common');
  const router = useRouter();
  const message = useErrorMessage();
  const [setup, setSetup] = useState<{ secret: string; qr: string } | null>(null);
  const [codes, setCodes] = useState<string[] | null>(null);
  const [loadError, setLoadError] = useState('');
  const { busy, error, submit } = useForm('/api/auth/2fa', (result) => {
    if (result.recoveryCodes) setCodes(result.recoveryCodes as string[]);
    else {
      router.push(home);
      router.refresh();
    }
  });

  useEffect(() => {
    if (!enroll) return;
    api<{ secret: string; qr: string }>('/api/auth/2fa').then(setSetup, (err) => setLoadError(message(err)));
  }, [enroll, message]);

  if (codes) {
    return (
      <div>
        <p className="font-medium">{t('recovery')}</p>
        <ul className="mt-4 grid grid-cols-2 gap-2 font-mono text-sm">
          {codes.map((code) => (
            <li key={code} className="border border-line px-3 py-2">
              {code}
            </li>
          ))}
        </ul>
        <button type="button" className="btn btn-primary mt-6 w-full" onClick={() => router.push(home)}>
          {t('proceed')}
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <p className="text-muted">{enroll ? t('twoFactorEnroll') : t('twoFactorVerify')}</p>
      {enroll && setup && (
        <div className="flex flex-col items-center gap-3 border border-line p-4">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={setup.qr} alt="QR" width={220} height={220} />
          <p className="text-sm text-muted">{t('secret')}</p>
          <code className="break-all text-sm" data-testid="totp-secret">
            {setup.secret}
          </code>
        </div>
      )}
      <label className="block">
        <span className="label">{t('code')}</span>
        <input name="code" className="input text-center text-2xl tracking-[0.3em]" inputMode="numeric" autoComplete="one-time-code" required minLength={6} maxLength={20} autoFocus />
      </label>
      <Feedback error={error || loadError} />
      <button className="btn btn-primary w-full" disabled={busy}>
        {c('actions.confirm')}
      </button>
    </form>
  );
}

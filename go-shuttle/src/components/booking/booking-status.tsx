'use client';

import { useLocale, useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';
import { Link, useRouter } from '@/i18n/navigation';
import type { BookingView } from '@/server/booking/view';
import { formatMoney } from '@/shared/money';
import { formatDateTime } from '@/shared/time';
import { api } from '../api';
import { Icon } from '../ui/icon';
import { StatusBadge } from '../ui/status-badge';
import { useErrorMessage } from '../ui/use-error';
import { ChangeForm } from './change-form';
import { saveDraft } from './draft';
import { PriceBreakdown } from './price-breakdown';

/** Booking details with payment, cancellation and repeat actions. Used by guests and accounts. */
export function BookingStatusView({ view, token, checkout, showAccountHint }: { view: BookingView; token: string | null; checkout: string | null; showAccountHint?: boolean }) {
  const t = useTranslations('booking.confirmation');
  const tc = useTranslations('common');
  const ts = useTranslations('booking.summary');
  const tb = useTranslations('booking.trip');
  const locale = useLocale() === 'de' ? 'de' : 'en';
  const router = useRouter();
  const message = useErrorMessage();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [cancelOpen, setCancelOpen] = useState(false);
  const [reason, setReason] = useState('');
  const [notice, setNotice] = useState('');
  const [changeOpen, setChangeOpen] = useState(false);

  const verifying = checkout === 'success' && view.paymentStatus !== 'paid' && view.status === 'pending_payment';

  // The webhook – not this page – decides about payment; poll until it arrives.
  useEffect(() => {
    if (!verifying) return;
    const timer = setInterval(() => router.refresh(), 3000);
    return () => clearInterval(timer);
  }, [verifying, router]);

  const intro = verifying
    ? t('verifying')
    : view.status === 'pending_payment'
      ? checkout === 'cancelled'
        ? t('checkoutCancelled')
        : view.canPayOnline
          ? t('pendingPayment')
          : t('paymentUnavailable')
      : {
          quote_requested: t('quoteRequested'),
          pending_approval: t('pendingApproval'),
          confirmed: t('confirmed'),
          completed: t('completed'),
          cancelled: t('cancelled'),
          rejected: t('rejected'),
        }[view.status];

  const act = async (task: () => Promise<void>) => {
    setBusy(true);
    setError('');
    try {
      await task();
    } catch (err) {
      setError(message(err));
    } finally {
      setBusy(false);
    }
  };

  const rows: [string, string][] = [
    [tb('pickup'), view.pickup],
    ...view.stops.map((s, i): [string, string] => [tb('stop', { number: i + 1 }), s]),
    ...(view.dropoff ? ([[tb('dropoff'), view.dropoff]] as [string, string][]) : []),
    [tb('date'), formatDateTime(view.pickupAt, locale)],
    ...(view.returnAt ? ([[tb('returnDate'), formatDateTime(view.returnAt, locale)]] as [string, string][]) : []),
    ...(view.durationHours ? ([[tb('duration'), String(view.durationHours)]] as [string, string][]) : []),
    [tb('passengers'), `${ts('passengers', { count: view.passengers })}, ${ts('luggage', { count: view.luggage })}`],
    ...(view.flightNumber ? ([[ts('flight', { number: '' }).trim(), view.flightNumber]] as [string, string][]) : []),
  ];

  return (
    <div className="grid gap-12 lg:grid-cols-[minmax(0,1fr)_24rem] lg:gap-20">
      <div>
        <p className="eyebrow">{t('received')}</p>
        <h1 className="h2 mt-1">{t('heading', { reference: view.reference })}</h1>
        <p className="lead mt-4" role="status">
          {intro}
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          <StatusBadge kind="booking" status={view.status} />
          {view.status !== 'quote_requested' && view.paymentMethod !== 'invoice' && view.paymentStatus !== 'open' && <StatusBadge kind="payment" status={view.paymentStatus} />}
          {view.paymentMethod === 'invoice' && <span className="badge badge-neutral">{tc('paymentMethod.invoice')}</span>}
        </div>

        {view.canPayOnline && !verifying && (
          <button
            type="button"
            className="btn btn-primary mt-8"
            disabled={busy}
            onClick={() =>
              void act(async () => {
                const { checkoutUrl } = await api<{ checkoutUrl: string }>(`/api/bookings/${view.reference}/pay`, { body: { token } });
                window.location.assign(checkoutUrl);
              })
            }
          >
            {t('payNow')} <Icon name="arrow" size={18} />
          </button>
        )}

        {view.rides.some((r) => r.driver || r.trackingUrl) && (
          <section className="mt-10">
            <h2 className="eyebrow">{t('rides')}</h2>
            <ul className="mt-3 border-t border-navy-900">
              {view.rides.map((r) => (
                <li key={r.id} className="flex flex-wrap items-center justify-between gap-3 border-b border-line py-4">
                  <div>
                    <p className="font-medium">{formatDateTime(r.pickupAt, locale)}</p>
                    <p className="text-sm text-muted">{[r.driver && `${t('driver')}: ${r.driver}`, r.vehicle].filter(Boolean).join(' · ')}</p>
                  </div>
                  <StatusBadge kind="ride" status={r.status} />
                  {r.trackingUrl && (
                    <a className="btn btn-dark btn-sm" href={r.trackingUrl}>
                      <Icon name="navigation" size={16} /> {t('track')}
                    </a>
                  )}
                </li>
              ))}
            </ul>
          </section>
        )}

        <dl className="mt-10 border-t border-navy-900">
          {rows.map(([k, v]) => (
            <div key={k + v} className="grid gap-1 border-b border-line py-3 sm:grid-cols-[12rem_1fr]">
              <dt className="text-muted">{k}</dt>
              <dd>{v}</dd>
            </div>
          ))}
        </dl>

        {view.cancellationRequested && <p className="mt-6 border-l-2 border-warn bg-warn/10 p-4 text-warn">{t('cancelRequested')}</p>}
        {view.changeRequested && <p className="mt-6 border-l-2 border-warn bg-warn/10 p-4 text-warn">{t('changeRequested')}</p>}
        {notice && (
          <p role="status" className="mt-6 border-l-2 border-ok bg-ok/10 p-4 text-ok">
            {notice}
          </p>
        )}
        {error && (
          <p role="alert" className="mt-6 border-l-2 border-bad bg-bad/10 p-4 text-bad">
            {error}
          </p>
        )}

        <div className="mt-8 flex flex-wrap gap-3">
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => {
              saveDraft({ tripType: view.tripType, pickup: view.repeat.pickup, dropoff: view.repeat.dropoff, stops: view.repeat.stops, passengers: view.passengers, luggage: view.luggage, durationHours: view.durationHours ?? undefined, classCode: view.vehicleClassCode });
              router.push('/booking');
            }}
          >
            {t('repeat')}
          </button>
          {view.canChange && !changeOpen && (
            <button type="button" className="btn btn-secondary" onClick={() => { setChangeOpen(true); setCancelOpen(false); }}>
              {t('change')}
            </button>
          )}
          {view.canCancel && !cancelOpen && (
            <button type="button" className="btn btn-danger" onClick={() => { setCancelOpen(true); setChangeOpen(false); }}>
              {t('cancel')}
            </button>
          )}
        </div>

        {view.canChange && changeOpen && (
          <ChangeForm
            view={view}
            token={token}
            onClose={() => setChangeOpen(false)}
            onDone={(message) => {
              setChangeOpen(false);
              setNotice(message);
            }}
          />
        )}

        {view.canCancel && cancelOpen && (
          <form
            className="mt-6 space-y-4 border border-navy-900 p-5"
            onSubmit={(e) => {
              e.preventDefault();
              void act(async () => {
                const result = await api<{ outcome: 'cancelled' | 'requested' }>(`/api/bookings/${view.reference}/cancel`, { body: { token, reason } });
                setCancelOpen(false);
                setNotice(result.outcome === 'cancelled' ? t('cancelledDone') : t('cancelRequested'));
                router.refresh();
              });
            }}
          >
            <p className="font-medium">{view.cancellationFree ? t('cancelFree') : t('cancelFee', { fee: formatMoney(view.cancellationFeeCents, locale) })}</p>
            <label className="block">
              <span className="label">{t('cancelReason')}</span>
              <input className="input" maxLength={500} value={reason} onChange={(e) => setReason(e.target.value)} />
            </label>
            <div className="flex flex-wrap gap-3">
              <button type="submit" className="btn btn-danger" disabled={busy}>
                {t('cancelConfirm')}
              </button>
              <button type="button" className="btn btn-secondary" onClick={() => setCancelOpen(false)}>
                {tc('actions.back')}
              </button>
            </div>
          </form>
        )}

        {token && <p className="mt-8 text-sm text-muted">{t('saveLink')}</p>}
        {showAccountHint && (
          <p className="mt-2 text-sm">
            <Link href="/auth/register" className="text-royal-500 underline underline-offset-4">
              {t('createAccount')}
            </Link>
          </p>
        )}
      </div>

      <aside className="lg:sticky lg:top-24 lg:self-start">
        <div className="border-t-2 border-navy-900 pt-4">
          <h2 className="mb-3 text-lg font-medium">{view.vehicleClass}</h2>
          <PriceBreakdown lines={view.lines} grossCents={view.grossCents} netCents={view.netCents} vatCents={view.vatCents} vatRate={view.vatRatePercent} voucherCents={view.voucherCents} />
          {view.invoices.length > 0 && (
            <ul className="mt-6 space-y-2 border-t border-line pt-4">
              {view.invoices.map((inv) => (
                <li key={inv.id}>
                  <a className="link-arrow" href={`/api/invoices/${inv.id}/pdf${token ? `?token=${token}` : ''}`}>
                    <Icon name="invoice" size={18} /> {inv.number}
                  </a>
                </li>
              ))}
            </ul>
          )}
        </div>
      </aside>
    </div>
  );
}

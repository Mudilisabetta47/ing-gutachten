'use client';

import { useLocale, useTranslations } from 'next-intl';
import { useState, type FormEvent } from 'react';
import { useRouter } from '@/i18n/navigation';
import type { BookingView } from '@/server/booking/view';
import type { GeoPoint } from '@/server/db/schema';
import { formatMoney } from '@/shared/money';
import { berlinParts } from '@/shared/time';
import { api } from '../api';
import { useErrorMessage } from '../ui/use-error';
import { AddressInput } from './address-input';

type Preview = { grossCents: number | null; deltaCents: number | null; direct: boolean };

const local = (iso: string) => {
  const p = berlinParts(new Date(iso));
  return { date: p.isoDate, time: p.time };
};

/** Change time, addresses or party size; the new price is shown before anything happens. */
export function ChangeForm({ view, token, onDone, onClose }: { view: BookingView; token: string | null; onDone: (notice: string) => void; onClose: () => void }) {
  const t = useTranslations('booking.change');
  const tb = useTranslations('booking.trip');
  const te = useTranslations('booking.extras');
  const c = useTranslations('common.actions');
  const locale = useLocale() === 'de' ? 'de' : 'en';
  const router = useRouter();
  const message = useErrorMessage();

  const start = local(view.pickupAt);
  const back = view.returnAt ? local(view.returnAt) : null;
  const [pickup, setPickup] = useState<GeoPoint | null>(view.change.pickup);
  const [dropoff, setDropoff] = useState<GeoPoint | null>(view.change.dropoff);
  const [stops, setStops] = useState<GeoPoint[]>(view.change.stops);
  const [date, setDate] = useState(start.date);
  const [time, setTime] = useState(start.time);
  const [returnDate, setReturnDate] = useState(back?.date ?? '');
  const [returnTime, setReturnTime] = useState(back?.time ?? '');
  const [hours, setHours] = useState(view.durationHours ?? 4);
  const [passengers, setPassengers] = useState(view.passengers);
  const [luggage, setLuggage] = useState(view.luggage);
  const [flight, setFlight] = useState(view.change.flightNumber ?? '');
  const [wishes, setWishes] = useState(view.change.wishes ?? '');
  const [note, setNote] = useState('');
  const [preview, setPreview] = useState<Preview | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const payload = (confirm: boolean) => ({
    token,
    confirm,
    pickup,
    dropoff: view.tripType === 'hourly' ? null : dropoff,
    stops,
    pickupAt: `${date}T${time}`,
    returnAt: view.tripType === 'return' ? `${returnDate}T${returnTime}` : null,
    durationHours: view.tripType === 'hourly' ? hours : null,
    passengers,
    luggage,
    flightNumber: flight || null,
    wishes: wishes || null,
    message: note,
  });

  const run = async (confirm: boolean) => {
    setBusy(true);
    setError('');
    try {
      if (!confirm) {
        setPreview(await api<Preview>(`/api/bookings/${view.reference}/change`, { body: payload(false) }));
      } else {
        const result = await api<{ outcome: 'applied' | 'requested' }>(`/api/bookings/${view.reference}/change`, { body: payload(true) });
        onDone(result.outcome === 'applied' ? t('applied') : t('requested'));
        router.refresh();
      }
    } catch (err) {
      setError(message(err));
    } finally {
      setBusy(false);
    }
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    void run(Boolean(preview));
  };

  // Any edit invalidates the shown price.
  const edit = <T,>(set: (v: T) => void) => (v: T) => {
    set(v);
    setPreview(null);
  };

  return (
    <form onSubmit={submit} className="mt-6 space-y-4 border border-navy-900 p-5" aria-label={t('title')}>
      <h2 className="text-lg font-medium">{t('title')}</h2>
      <AddressInput label={tb('pickup')} value={pickup} onChange={edit(setPickup)} />
      {view.tripType !== 'hourly' && (
        <>
          {stops.map((stop, i) => (
            <p key={`${stop.address}-${i}`} className="flex items-center justify-between gap-3 text-sm">
              <span>
                {tb('stop', { number: i + 1 })}: {stop.address}
              </span>
              <button type="button" className="underline underline-offset-4" onClick={() => edit(setStops)(stops.filter((_, x) => x !== i))}>
                {tb('removeStop')}
              </button>
            </p>
          ))}
          <AddressInput label={tb('dropoff')} icon="flag" value={dropoff} onChange={edit(setDropoff)} />
        </>
      )}
      <div className="grid grid-cols-2 gap-4">
        <label>
          <span className="label">{tb('date')}</span>
          <input type="date" className="input" required value={date} onChange={(e) => edit(setDate)(e.target.value)} />
        </label>
        <label>
          <span className="label">{tb('time')}</span>
          <input type="time" className="input" required value={time} onChange={(e) => edit(setTime)(e.target.value)} />
        </label>
        {view.tripType === 'return' && (
          <>
            <label>
              <span className="label">{tb('returnDate')}</span>
              <input type="date" className="input" required min={date} value={returnDate} onChange={(e) => edit(setReturnDate)(e.target.value)} />
            </label>
            <label>
              <span className="label">{tb('returnTime')}</span>
              <input type="time" className="input" required value={returnTime} onChange={(e) => edit(setReturnTime)(e.target.value)} />
            </label>
          </>
        )}
        {view.tripType === 'hourly' && (
          <label>
            <span className="label">{tb('duration')}</span>
            <input type="number" className="input" min={1} max={24} required value={hours} onChange={(e) => edit(setHours)(Number(e.target.value))} />
          </label>
        )}
        <label>
          <span className="label">{tb('passengers')}</span>
          <input type="number" className="input" min={1} max={60} required value={passengers} onChange={(e) => edit(setPassengers)(Number(e.target.value))} />
        </label>
        <label>
          <span className="label">{tb('luggage')}</span>
          <input type="number" className="input" min={0} max={80} required value={luggage} onChange={(e) => edit(setLuggage)(Number(e.target.value))} />
        </label>
        <label>
          <span className="label">{te('flight')}</span>
          <input className="input uppercase" maxLength={12} pattern="[A-Za-z0-9 ]*" value={flight} onChange={(e) => edit(setFlight)(e.target.value)} />
        </label>
      </div>
      <label className="block">
        <span className="label">{te('wishes')}</span>
        <textarea className="input" maxLength={1000} value={wishes} onChange={(e) => edit(setWishes)(e.target.value)} />
      </label>
      <label className="block">
        <span className="label">{t('message')}</span>
        <input className="input" maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} />
      </label>

      {preview && (
        <div role="status" className="border-l-2 border-royal-500 bg-mist p-4">
          <p className="font-medium">{preview.grossCents != null ? t('newPrice', { price: formatMoney(preview.grossCents, locale) }) : t('priceIndividual')}</p>
          {preview.deltaCents != null && preview.deltaCents !== 0 && <p className="text-sm text-muted">{t('difference', { amount: `${preview.deltaCents > 0 ? '+' : ''}${formatMoney(preview.deltaCents, locale)}` })}</p>}
          <p className="mt-1 text-sm text-muted">{preview.direct ? t('directHint') : t('requestHint')}</p>
        </div>
      )}
      {error && (
        <p role="alert" className="border-l-2 border-bad bg-bad/10 p-4 text-bad">
          {error}
        </p>
      )}
      <div className="flex flex-wrap gap-3">
        <button type="submit" className="btn btn-primary" disabled={busy || !pickup || (view.tripType !== 'hourly' && !dropoff)}>
          {preview ? (preview.direct ? t('apply') : t('send')) : t('calculate')}
        </button>
        <button type="button" className="btn btn-secondary" onClick={onClose}>
          {c('back')}
        </button>
      </div>
    </form>
  );
}

'use client';

import { useTranslations } from 'next-intl';
import { useState, type FormEvent } from 'react';
import { useRouter } from '@/i18n/navigation';
import { Feedback } from '../app/feedback';
import { useErrorMessage } from '../ui/use-error';
import { sendOrQueue } from './pwa';
import { SignaturePad } from './signature-pad';

const FLOW = ['assigned', 'accepted', 'en_route', 'arrived', 'passenger_on_board', 'in_progress', 'destination_reached', 'completed'] as const;
type Status = (typeof FLOW)[number];

function currentPosition(): Promise<{ lat: number; lng: number } | null> {
  if (!navigator.geolocation) return Promise.resolve(null);
  return new Promise((resolve) =>
    navigator.geolocation.getCurrentPosition(
      (p) => resolve({ lat: p.coords.latitude, lng: p.coords.longitude }),
      () => resolve(null),
      { timeout: 3000, maximumAge: 60_000 },
    ),
  );
}

export function RideControls({ rideId, status, odometer, waitingMinutes }: { rideId: string; status: Status; odometer: number; waitingMinutes: number }) {
  const t = useTranslations('driver');
  const c = useTranslations('common');
  const router = useRouter();
  const message = useErrorMessage();
  // Optimistic state keeps the stepper usable while offline.
  const [local, setLocal] = useState<Status>(status);
  const [server, setServer] = useState(status);
  if (server !== status) {
    setServer(status);
    setLocal(status);
  }
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [km, setKm] = useState('');
  const [waiting, setWaiting] = useState(String(waitingMinutes || ''));
  // The server measures waiting time at boarding; show that value for correction.
  const [measured, setMeasured] = useState(waitingMinutes);
  if (measured !== waitingMinutes) {
    setMeasured(waitingMinutes);
    setWaiting(String(waitingMinutes || ''));
  }
  const [signature, setSignature] = useState<string | null>(null);
  const [signedBy, setSignedBy] = useState('');
  const [declining, setDeclining] = useState(false);
  const [reason, setReason] = useState('');

  const index = FLOW.indexOf(local);
  const next = FLOW[index + 1] as Exclude<Status, 'assigned'> | undefined;
  const needsOdometer = next === 'passenger_on_board' || next === 'completed';

  const advance = async (e: FormEvent) => {
    e.preventDefault();
    if (!next) return;
    setBusy(true);
    setError('');
    try {
      const position = await currentPosition();
      const result = await sendOrQueue(`/api/driver/rides/${rideId}`, {
        action: 'status',
        to: next,
        ...(position ?? {}),
        odometerKm: needsOdometer ? Number(km) : null,
        waitingMinutes: waiting ? Number(waiting) : null,
        signature: next === 'completed' ? signature : null,
        signedByName: next === 'completed' ? signedBy || null : null,
      });
      setLocal(next);
      setKm('');
      if (result === 'sent') router.refresh();
    } catch (err) {
      setError(message(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="space-y-4">
      <ol className="grid grid-cols-8 gap-1" aria-label={c('rideStatus.in_progress')}>
        {FLOW.map((s, i) => (
          <li key={s} className={`h-1.5 ${i <= index ? 'bg-royal-500' : 'bg-line'}`}>
            <span className="sr-only">
              {c(`rideStatus.${s}`)}
              {i === index ? ' ✓' : ''}
            </span>
          </li>
        ))}
      </ol>
      <p className="text-lg font-medium" role="status">
        {c(`rideStatus.${local}`)}
      </p>

      {next && (
        <form onSubmit={advance} className="space-y-3">
          {needsOdometer && (
            <label className="block">
              <span className="label">{next === 'completed' ? t('odometerEnd') : t('odometerStart')}</span>
              <input className="input text-lg" type="number" inputMode="numeric" required min={0} value={km} placeholder={String(odometer)} onChange={(e) => setKm(e.target.value)} />
            </label>
          )}
          {(next === 'passenger_on_board' || next === 'completed') && (
            <label className="block">
              <span className="label">{t('waiting')}</span>
              <input className="input" type="number" inputMode="numeric" min={0} max={1440} value={waiting} onChange={(e) => setWaiting(e.target.value)} />
            </label>
          )}
          {next === 'completed' && (
            <>
              <SignaturePad label={t('signature')} clearLabel={t('clear')} onChange={setSignature} />
              <label className="block">
                <span className="label">{t('signedBy')}</span>
                <input className="input" value={signedBy} onChange={(e) => setSignedBy(e.target.value)} />
              </label>
            </>
          )}
          <button className="btn btn-primary min-h-16 w-full text-lg" disabled={busy}>
            {t(`action.${next}`)}
          </button>
        </form>
      )}

      {local === 'assigned' &&
        (declining ? (
          <form
            className="space-y-2"
            onSubmit={(e) => {
              e.preventDefault();
              void sendOrQueue(`/api/driver/rides/${rideId}`, { action: 'decline', reason }).then(() => router.push('/driver'), (err) => setError(message(err)));
            }}
          >
            <label className="block">
              <span className="label">{t('declineReason')}</span>
              <input className="input" required minLength={3} value={reason} onChange={(e) => setReason(e.target.value)} />
            </label>
            <button className="btn btn-danger w-full">{t('decline')}</button>
          </form>
        ) : (
          <button type="button" className="btn btn-secondary w-full" onClick={() => setDeclining(true)}>
            {t('decline')}
          </button>
        ))}
      <Feedback error={error} />
    </section>
  );
}

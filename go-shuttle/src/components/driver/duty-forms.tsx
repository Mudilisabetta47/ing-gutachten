'use client';

import { useTranslations } from 'next-intl';
import { useState, type FormEvent } from 'react';
import { api } from '../api';
import { Feedback } from '../app/feedback';
import { useAction } from '../app/use-action';

export function ShiftClock({ since }: { since: string | null }) {
  const t = useTranslations('driver');
  const { busy, error, run } = useAction();
  const [pause, setPause] = useState('0');
  return (
    <section className="border border-line bg-white p-4">
      {since ? (
        <>
          <p className="font-medium">{t('onDuty', { time: since })}</p>
          <div className="mt-3 flex items-end gap-2">
            <label className="w-32">
              <span className="label">{t('break')}</span>
              <input className="input" type="number" inputMode="numeric" min={0} max={600} value={pause} onChange={(e) => setPause(e.target.value)} />
            </label>
            <button type="button" className="btn btn-secondary flex-1" disabled={busy} onClick={() => void run(() => api('/api/driver/duty', { body: { action: 'clockOut', breakMinutes: Number(pause) || 0 } }))}>
              {t('clockOut')}
            </button>
          </div>
        </>
      ) : (
        <button type="button" className="btn btn-dark w-full" disabled={busy} onClick={() => void run(() => api('/api/driver/duty', { body: { action: 'clockIn' } }))}>
          {t('clockIn')}
        </button>
      )}
      <Feedback error={error} />
    </section>
  );
}

export function VehicleForms({ vehicles, defaultVehicleId }: { vehicles: { id: string; label: string; odometerKm: number }[]; defaultVehicleId: string }) {
  const t = useTranslations('driver');
  const f = useTranslations('ops.fields');
  const o = useTranslations('ops.options');
  const [vehicleId, setVehicleId] = useState(defaultVehicleId || (vehicles[0]?.id ?? ''));
  const handover = useAction();
  const damage = useAction();
  const vehicle = vehicles.find((v) => v.id === vehicleId);

  const submitHandover = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    const data = new FormData(form);
    void handover.run(async () => {
      await api('/api/driver/duty', {
        body: {
          action: 'handover',
          vehicleId,
          type: data.get('type'),
          odometerKm: Number(data.get('odometerKm')),
          fuelPercent: data.get('fuelPercent') ? Number(data.get('fuelPercent')) : null,
          clean: data.get('clean') === 'on',
          notes: data.get('notes'),
        },
      });
      form.reset();
    }, t('handover.done'));
  };

  const submitDamage = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    const data = new FormData(form);
    data.set('vehicleId', vehicleId);
    void damage.run(async () => {
      await api('/api/driver/damage', { method: 'POST', body: data });
      form.reset();
    }, t('damage.done'));
  };

  return (
    <div className="space-y-6">
      <label className="block">
        <span className="label">{f('vehicleId')}</span>
        <select className="input" value={vehicleId} onChange={(e) => setVehicleId(e.target.value)}>
          {vehicles.map((v) => (
            <option key={v.id} value={v.id}>
              {v.label}
            </option>
          ))}
        </select>
      </label>
      <form onSubmit={submitHandover} className="space-y-3 border border-line bg-white p-4">
        <h2 className="text-lg font-medium">{t('handover.title')}</h2>
        <select name="type" className="input" aria-label={t('handover.title')}>
          <option value="takeover">{t('handover.takeover')}</option>
          <option value="return">{t('handover.return')}</option>
        </select>
        <label className="block">
          <span className="label">{t('handover.odometer')}</span>
          <input name="odometerKm" className="input" type="number" inputMode="numeric" required min={vehicle?.odometerKm ?? 0} placeholder={String(vehicle?.odometerKm ?? '')} />
        </label>
        <label className="block">
          <span className="label">{t('handover.fuel')}</span>
          <input name="fuelPercent" className="input" type="number" inputMode="numeric" min={0} max={100} />
        </label>
        <label className="flex items-center gap-3">
          <input type="checkbox" name="clean" defaultChecked className="size-5 accent-royal-500" />
          {t('handover.clean')}
        </label>
        <label className="block">
          <span className="label">{t('handover.notes')}</span>
          <textarea name="notes" className="input" maxLength={1000} />
        </label>
        <button className="btn btn-primary w-full" disabled={handover.busy || !vehicleId}>
          {t('handover.submit')}
        </button>
        <Feedback error={handover.error} notice={handover.notice} />
      </form>
      <form onSubmit={submitDamage} className="space-y-3 border border-line bg-white p-4">
        <h2 className="text-lg font-medium">{t('damage.title')}</h2>
        <label className="block">
          <span className="label">{t('damage.severity')}</span>
          <select name="severity" className="input">
            {(['minor', 'major', 'not_drivable'] as const).map((s) => (
              <option key={s} value={s}>
                {o(s)}
              </option>
            ))}
          </select>
        </label>
        <label className="block">
          <span className="label">{t('damage.description')}</span>
          <textarea name="description" className="input" required minLength={5} maxLength={2000} />
        </label>
        <label className="block">
          <span className="label">{t('damage.photos')}</span>
          <input type="file" name="photos" accept="image/jpeg,image/png,image/webp" capture="environment" multiple className="input py-2.5" />
        </label>
        <button className="btn btn-danger w-full" disabled={damage.busy || !vehicleId}>
          {t('damage.submit')}
        </button>
        <Feedback error={damage.error} notice={damage.notice} />
      </form>
    </div>
  );
}

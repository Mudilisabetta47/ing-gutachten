'use client';

import { useTranslations } from 'next-intl';
import { useState, type FormEvent } from 'react';
import type { PricingSettingsData, ProviderSettingsData } from '@/server/db/schema';
import { api } from '../api';
import { Feedback } from '../app/feedback';
import { useAction } from '../app/use-action';
import { Panel, TableWrap } from '../app/ui';

const STATES = ['BW', 'BY', 'BE', 'BB', 'HB', 'HH', 'HE', 'MV', 'NI', 'NW', 'RP', 'SL', 'SN', 'ST', 'SH', 'TH'];
const TEXT_KEYS = ['nightStart', 'nightEnd', 'holidayRegion', 'baseLabel', 'waitingBilling'] as const;
const NUMBER_KEYS = [
  'vatRatePercent', 'nightSurchargePercent', 'weekendSurchargePercent', 'holidaySurchargePercent', 'returnDiscountPercent', 'hourlyMinimumHours', 'hourlyIncludedKmPerHour',
  'freeWaitingMinutes', 'freeWaitingMinutesAirport', 'minLeadTimeMinutes', 'maxAutoPriceKm', 'deadheadFreeKm', 'freeCancellationHours', 'lateCancellationFeePercent', 'quoteValidityMinutes', 'dayRateHours', 'baseLat', 'baseLng',
] as const;
const OPTIONAL_SURCHARGES = ['nightSurchargePercent', 'weekendSurchargePercent', 'holidaySurchargePercent'];

export function PricingSettingsForm({ settings }: { settings: PricingSettingsData }) {
  const t = useTranslations('ops.pricing');
  const c = useTranslations('common');
  const { busy, error, notice, run } = useAction();
  const [values, setValues] = useState<Record<string, string>>(() => Object.fromEntries([...TEXT_KEYS, ...NUMBER_KEYS].map((k) => [k, String(settings[k])])));
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const data = {
      currency: 'EUR',
      ...Object.fromEntries(TEXT_KEYS.map((k) => [k, values[k]])),
      ...Object.fromEntries(NUMBER_KEYS.map((k) => [k, Number(values[k]!.replace(',', '.'))])),
    };
    void run(() => api('/api/ops/settings', { method: 'PUT', body: { kind: 'pricing', data } }), c('state.saved'));
  };
  const set = (k: string, v: string) => setValues((all) => ({ ...all, [k]: v }));
  return (
    <Panel title={t('settings')}>
      <p className="mb-4 text-sm text-muted">{t('notice')}</p>
      <form onSubmit={submit} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {[...NUMBER_KEYS.slice(0, 1), ...TEXT_KEYS.slice(0, 3), ...NUMBER_KEYS.slice(1), TEXT_KEYS[3], TEXT_KEYS[4]].map((k) => (
          <label key={k}>
            <span className="label">{t(k)}</span>
            {k === 'waitingBilling' ? (
              <select className="input" value={values[k]} onChange={(e) => set(k, e.target.value)}>
                <option value="review">{t('waitingReview')}</option>
                <option value="automatic">{t('waitingAutomatic')}</option>
              </select>
            ) : k === 'holidayRegion' ? (
              <select className="input" value={values[k]} onChange={(e) => set(k, e.target.value)}>
                {STATES.map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            ) : (
              <input className="input" type={k === 'nightStart' || k === 'nightEnd' ? 'time' : 'text'} inputMode={(NUMBER_KEYS as readonly string[]).includes(k) ? 'decimal' : undefined} required value={values[k]} onChange={(e) => set(k, e.target.value)} />
            )}
            {OPTIONAL_SURCHARGES.includes(k) && <span className="hint block">{t('surchargeHint')}</span>}
          </label>
        ))}
        <div className="sm:col-span-2 lg:col-span-4">
          <button className="btn btn-primary" disabled={busy}>
            {c('actions.save')}
          </button>
          <Feedback error={error} notice={notice} />
        </div>
      </form>
    </Panel>
  );
}

type Rate = { companyId: string; vehicleClassId: string; basePriceCents: number | null; perKmCents: number | null; perHourCents: number | null; minFareCents: number | null; perDayCents: number | null };
const RATE_KEYS = ['basePriceCents', 'perKmCents', 'perHourCents', 'perDayCents', 'minFareCents'] as const;

export function CompanyRates({ companies, classes, rates }: { companies: { id: string; name: string }[]; classes: { id: string; name: string }[]; rates: Rate[] }) {
  const t = useTranslations('ops.pricing');
  const f = useTranslations('ops.fields');
  const c = useTranslations('common');
  const [companyId, setCompanyId] = useState(companies[0]?.id ?? '');
  const { busy, error, notice, run } = useAction();
  if (!companies.length) return null;
  return (
    <Panel title={t('companyRates')}>
      <p className="mb-3 text-sm text-muted">{t('ratesHint')}</p>
      <select className="input mb-4 max-w-sm" aria-label={f('companyId')} value={companyId} onChange={(e) => setCompanyId(e.target.value)}>
        {companies.map((x) => (
          <option key={x.id} value={x.id}>
            {x.name}
          </option>
        ))}
      </select>
      <TableWrap>
        <table className="table">
          <thead>
            <tr>
              <th>{f('vehicleClassId')}</th>
              {RATE_KEYS.map((k) => (
                <th key={k}>{f(k)}</th>
              ))}
              <th />
            </tr>
          </thead>
          <tbody>
            {classes.map((cls) => {
              const rate = rates.find((r) => r.companyId === companyId && r.vehicleClassId === cls.id);
              const formId = `rate-${cls.id}`;
              return (
                <tr key={`${companyId}-${cls.id}`}>
                  <td className="font-medium">{cls.name}</td>
                  {RATE_KEYS.map((k) => (
                    <td key={k}>
                      <input form={formId} name={k} className="input !min-h-9 w-28" inputMode="decimal" aria-label={`${cls.name} ${f(k)}`} defaultValue={rate?.[k] != null ? (rate[k]! / 100).toFixed(2) : ''} />
                    </td>
                  ))}
                  <td>
                    <form
                      id={formId}
                      onSubmit={(e) => {
                        e.preventDefault();
                        const data = new FormData(e.currentTarget);
                        const body = { companyId, vehicleClassId: cls.id, ...Object.fromEntries(RATE_KEYS.map((k) => { const v = String(data.get(k) ?? '').trim(); return [k, v ? Math.round(Number(v.replace(',', '.')) * 100) : null]; })) };
                        void run(() => api('/api/ops/company-rates', { method: 'PUT', body }), c('state.saved'));
                      }}
                    >
                      <button className="btn btn-secondary btn-sm" disabled={busy}>
                        {c('actions.save')}
                      </button>
                    </form>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </TableWrap>
      <Feedback error={error} notice={notice} />
    </Panel>
  );
}

export function ContentEditor({ pages }: { pages: { slug: string; locale: string; title: string; body: string }[] }) {
  const t = useTranslations('ops.content');
  const c = useTranslations('common');
  const { busy, error, notice, run } = useAction();
  const [key, setKey] = useState(`${pages[0]!.slug}|de`);
  const [drafts, setDrafts] = useState(() => Object.fromEntries(pages.map((p) => [`${p.slug}|${p.locale}`, { title: p.title, body: p.body }])));
  const [slug, locale] = key.split('|') as [string, string];
  const draft = drafts[key]!;
  const set = (patch: Partial<typeof draft>) => setDrafts((all) => ({ ...all, [key]: { ...draft, ...patch } }));
  return (
    <Panel title={t('legal')}>
      <form
        className="space-y-3"
        onSubmit={(e) => {
          e.preventDefault();
          void run(() => api('/api/ops/settings', { method: 'PUT', body: { kind: 'content', data: { slug, locale, ...draft } } }), c('state.saved'));
        }}
      >
        <div className="flex flex-wrap gap-3">
          <label>
            <span className="label">{t('page')}</span>
            <select className="input" value={slug} onChange={(e) => setKey(`${e.target.value}|${locale}`)}>
              {[...new Set(pages.map((p) => p.slug))].map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </label>
          <label>
            <span className="label">{t('language')}</span>
            <select className="input" value={locale} onChange={(e) => setKey(`${slug}|${e.target.value}`)}>
              <option value="de">Deutsch</option>
              <option value="en">English</option>
            </select>
          </label>
        </div>
        <label className="block">
          <span className="label">{t('pageTitle')}</span>
          <input className="input" required value={draft.title} onChange={(e) => set({ title: e.target.value })} />
        </label>
        <label className="block">
          <span className="label">{t('body')}</span>
          <textarea className="input !min-h-96 font-mono text-sm" value={draft.body} onChange={(e) => set({ body: e.target.value })} />
        </label>
        <button className="btn btn-primary" disabled={busy}>
          {c('actions.save')}
        </button>
        <Feedback error={error} notice={notice} />
      </form>
    </Panel>
  );
}

export function ProviderForm({ data }: { data: ProviderSettingsData }) {
  const t = useTranslations('ops.content');
  const c = useTranslations('common');
  const { busy, error, notice, run } = useAction();
  return (
    <Panel title={t('provider')}>
      <p className="mb-4 text-sm text-muted">{t('providerHint')}</p>
      <form
        className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3"
        onSubmit={(e) => {
          e.preventDefault();
          const values = Object.fromEntries(new FormData(e.currentTarget));
          void run(() => api('/api/ops/settings', { method: 'PUT', body: { kind: 'provider', data: values } }), c('state.saved'));
        }}
      >
        {(Object.keys(data) as (keyof ProviderSettingsData)[]).map((k) => (
          <label key={k}>
            <span className="label">{t(`fields.${k}`)}</span>
            <input name={k} className="input" defaultValue={data[k]} />
          </label>
        ))}
        <div className="sm:col-span-2 lg:col-span-3">
          <button className="btn btn-primary" disabled={busy}>
            {c('actions.save')}
          </button>
          <Feedback error={error} notice={notice} />
        </div>
      </form>
    </Panel>
  );
}

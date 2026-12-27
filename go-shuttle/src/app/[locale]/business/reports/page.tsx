import { getTranslations } from 'next-intl/server';
import { PageTitle, Panel, TableWrap } from '@/components/app/ui';
import { BarChart } from '@/components/portal/bar-chart';
import { requireCompanyPage } from '@/server/business/page';
import { companyStatistics } from '@/server/reporting/stats';
import { formatMoney } from '@/shared/money';

/** Rounds the axis maximum to a readable step. */
function niceTicks(max: number) {
  const step = [1, 2, 5, 10].map((f) => f * 10 ** Math.floor(Math.log10(Math.max(max, 100) / 4))).find((s) => s * 4 >= max) ?? max / 4;
  return [0, 1, 2, 3, 4].map((i) => i * step);
}

export default async function Page({ params }: { params: Promise<{ locale: 'de' | 'en' }> }) {
  const { locale } = await params;
  const { company } = await requireCompanyPage(locale, 'statistics.view');
  const t = await getTranslations('business');
  const stats = await companyStatistics(company.id, 6);
  const monthName = (m: string) => new Intl.DateTimeFormat(locale === 'de' ? 'de-DE' : 'en-GB', { month: 'short', year: '2-digit' }).format(new Date(`${m}-15T12:00:00Z`));
  const euros = (cents: number) => new Intl.NumberFormat(locale === 'de' ? 'de-DE' : 'en-GB', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 }).format(cents / 100);
  return (
    <>
      <PageTitle title={t('nav.reports')} />
      <Panel title={t('volume')}>
        <BarChart label={t('statistics')} data={stats.months.map((m) => ({ label: monthName(m.month), value: m.grossCents, formatted: formatMoney(m.grossCents, locale) }))} ticks={niceTicks(Math.max(...stats.months.map((m) => m.grossCents))).map((v) => ({ value: v, formatted: euros(v) }))} />
      </Panel>
      <div className="mt-6 grid gap-6 xl:grid-cols-2">
        <Panel title={t('statistics')}>
          <TableWrap>
            <table className="table">
              <thead>
                <tr>
                  <th>{t('month')}</th>
                  <th className="text-right">{t('rides')}</th>
                  <th className="text-right">{t('distance')}</th>
                  <th className="text-right">{t('volume')}</th>
                </tr>
              </thead>
              <tbody>
                {stats.months.map((m) => (
                  <tr key={m.month}>
                    <td>{monthName(m.month)}</td>
                    <td className="text-right">{m.rides}</td>
                    <td className="text-right">{Math.round(m.distanceM / 1000)}</td>
                    <td className="text-right">{formatMoney(m.grossCents, locale)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </TableWrap>
        </Panel>
        <Panel title={t('byCostCenter')}>
          <TableWrap>
            <table className="table">
              <thead>
                <tr>
                  <th>{t('costCenter')}</th>
                  <th className="text-right">{t('rides')}</th>
                  <th className="text-right">{t('volume')}</th>
                </tr>
              </thead>
              <tbody>
                {stats.costCenters.map((c) => (
                  <tr key={c.code}>
                    <td>{c.code}</td>
                    <td className="text-right">{c.rides}</td>
                    <td className="text-right">{formatMoney(c.grossCents, locale)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </TableWrap>
        </Panel>
      </div>
    </>
  );
}

import { getTranslations } from 'next-intl/server';
import { Empty, PageTitle, Panel, Stat, TableWrap } from '@/components/app/ui';
import { BarChart } from '@/components/portal/bar-chart';
import { requirePage } from '@/server/auth/guard';
import { revenueReport } from '@/server/reporting/revenue';
import { dashboard, expiringItems } from '@/server/reporting/stats';
import { niceTicks } from '@/shared/chart';
import { formatMoney } from '@/shared/money';
import { addDays, berlinParts, formatDate } from '@/shared/time';

export default async function Page({ params }: { params: Promise<{ locale: 'de' | 'en' }> }) {
  const { locale } = await params;
  await requirePage(locale, 'ops.finance');
  const t = await getTranslations('ops.reports');
  const td = await getTranslations('ops.dashboard');
  const [report, today, expiring] = await Promise.all([revenueReport(), dashboard(), expiringItems(30)]);
  const now = berlinParts(new Date()).isoDate;
  const monthName = (m: string) => new Intl.DateTimeFormat(locale === 'de' ? 'de-DE' : 'en-GB', { month: 'short', year: '2-digit' }).format(new Date(`${m}-15T12:00:00Z`));
  const euros = (cents: number) => new Intl.NumberFormat(locale === 'de' ? 'de-DE' : 'en-GB', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 }).format(cents / 100);
  const money = (v: number) => formatMoney(v, locale);
  const table = (title: string, head: string, rows: { key: string; label: string; rides: number; gross: number }[]) => (
    <Panel title={title}>
      {rows.length === 0 ? (
        <Empty>{t('noData')}</Empty>
      ) : (
        <TableWrap>
          <table className="table">
            <thead>
              <tr>
                <th>{head}</th>
                <th className="text-right">{t('orders')}</th>
                <th className="text-right">{t('revenue')}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.key}>
                  <td>{r.label}</td>
                  <td className="text-right">{r.rides}</td>
                  <td className="text-right">{money(r.gross)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </TableWrap>
      )}
    </Panel>
  );
  const previousMonth = addDays(`${now.slice(0, 7)}-01`, -1).slice(0, 7);
  return (
    <>
      <PageTitle title={t('title')} />
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        <Stat label={td('revenueToday')} value={money(today.revenueTodayCents)} />
        <Stat label={td('revenueMonth')} value={money(today.revenueMonthCents)} />
        <Stat label={t('average')} value={money(report.last90.avg)} hint={t('last90')} />
        <Stat label={t('cancellationRate')} value={report.last90.orders ? `${Math.round((report.last90.cancelled / report.last90.orders) * 100)} %` : '—'} hint={t('last90')} />
        <Stat label={t('receivables')} value={money(report.receivables.open)} hint={`${t('overdue')}: ${money(report.receivables.overdue)}`} />
        <Stat label={t('voucherCredit')} value={money(report.vouchers.balance)} hint={t('vouchers', { count: report.vouchers.count })} />
      </div>
      <Panel title={t('byMonth')} className="mt-6">
        <BarChart label={t('byMonth')} data={report.months.map((m) => ({ label: monthName(m.month), value: m.grossCents, formatted: money(m.grossCents) }))} ticks={niceTicks(Math.max(...report.months.map((m) => m.grossCents))).map((v) => ({ value: v, formatted: euros(v) }))} />
        <p className="mt-3 text-sm text-muted">{t('basis')}</p>
      </Panel>
      <div className="mt-6 grid gap-6 xl:grid-cols-2">
        {table(t('byClass'), t('class'), report.classes.map((c) => ({ key: c.name, label: c.name, rides: c.rides, gross: c.gross })))}
        {table(t('bySource'), t('source'), report.sources.map((s) => ({ key: s.source, label: t(`sources.${s.source}` as 'sources.web'), rides: s.rides, gross: s.gross })))}
      </div>
      <div className="mt-6 grid gap-6 xl:grid-cols-2">
        <Panel title={t('export')}>
          <p className="text-sm text-muted">{t('exportHint')}</p>
          <div className="mt-4 flex flex-wrap gap-2">
            {[now.slice(0, 7), previousMonth].map((month) => (
              <span key={month} className="flex gap-2">
                <a className="btn btn-secondary btn-sm" href={`/api/ops/reports/export?type=invoices&month=${month}`}>
                  {t('invoicesCsv', { month: monthName(month) })}
                </a>
                <a className="btn btn-secondary btn-sm" href={`/api/ops/reports/export?type=bookings&month=${month}`}>
                  {t('bookingsCsv', { month: monthName(month) })}
                </a>
              </span>
            ))}
          </div>
        </Panel>
        <Panel title={td('expiring')}>
          {expiring.length === 0 ? (
            <Empty>{td('nothingExpiring')}</Empty>
          ) : (
            <TableWrap>
              <table className="table">
                <tbody>
                  {expiring.slice(0, 15).map((e) => (
                    <tr key={`${e.entity}-${e.id}-${e.what}`}>
                      <td>{e.label}</td>
                      <td>{td.has(`what.${e.what}` as 'what.license') ? td(`what.${e.what}` as 'what.license') : e.what}</td>
                      <td className="text-right">
                        <span className={`badge ${e.date < now ? 'badge-red' : 'badge-amber'}`}>{formatDate(e.date, locale)}</span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </TableWrap>
          )}
        </Panel>
      </div>
    </>
  );
}

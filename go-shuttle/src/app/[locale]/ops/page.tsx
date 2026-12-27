import { getTranslations } from 'next-intl/server';
import { Empty, PageTitle, Panel, Stat, TableWrap } from '@/components/app/ui';
import { Link } from '@/i18n/navigation';
import { requirePage } from '@/server/auth/guard';
import { can } from '@/server/auth/permissions';
import { dashboard, expiringItems } from '@/server/reporting/stats';
import { formatMoney } from '@/shared/money';
import { berlinParts, formatDate } from '@/shared/time';

export default async function Page({ params }: { params: Promise<{ locale: 'de' | 'en' }> }) {
  const { locale } = await params;
  const session = await requirePage(locale, 'ops.access');
  const t = await getTranslations('ops.dashboard');
  const [s, expiring] = await Promise.all([dashboard(), expiringItems(30)]);
  const finance = can(session.user.role, 'ops.finance');
  const today = berlinParts(new Date()).isoDate;
  const warnings = [
    { count: s.warnings.unassigned, key: 'unassigned', href: '/ops/dispatch' },
    { count: s.warnings.delayed, key: 'delayed', href: '/ops/live' },
    { count: s.warnings.cancellations, key: 'cancellations', href: '/ops/bookings' },
    { count: s.warnings.tickets, key: 'tickets', href: '/ops/support' },
    { count: s.warnings.damages, key: 'damages', href: '/ops/fleet' },
  ] as const;
  return (
    <>
      <PageTitle title="Dashboard">
        <Link href="/ops/bookings/new" className="btn btn-primary btn-sm">
          + {(await getTranslations('ops.bookings'))('newBooking')}
        </Link>
      </PageTitle>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4">
        <Stat label={t('todayRides')} value={s.todayRides} />
        <Stat label={t('upcomingRides')} value={s.upcomingRides} />
        <Stat label={t('openRequests')} value={s.openRequests} />
        <Stat label={t('runningRides')} value={s.runningRides} />
        <Stat label={t('availableDrivers')} value={s.availableDrivers} />
        <Stat label={t('availableVehicles')} value={s.availableVehicles} />
        {finance && <Stat label={t('revenueToday')} value={formatMoney(s.revenueTodayCents, locale)} hint={`${t('revenueMonth')}: ${formatMoney(s.revenueMonthCents, locale)}`} />}
        {finance && <Stat label={t('openPayments')} value={formatMoney(s.openPaymentCents, locale)} hint={`${s.openPaymentCount}`} />}
      </div>
      <div className="mt-6 grid gap-6 xl:grid-cols-2">
        <Panel title={t('warnings')}>
          {warnings.every((w) => !w.count) ? (
            <Empty>{t('noWarnings')}</Empty>
          ) : (
            <ul className="divide-y divide-line">
              {warnings.filter((w) => w.count).map((w) => (
                <li key={w.key}>
                  <Link href={w.href} className="flex items-center justify-between gap-3 border-l-2 border-warn py-3 pl-3 hover:bg-mist">
                    {t(`w.${w.key}`, { count: w.count })}
                    <span aria-hidden="true">→</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Panel>
        <Panel title={t('expiring')}>
          {expiring.length === 0 ? (
            <Empty>{t('nothingExpiring')}</Empty>
          ) : (
            <TableWrap>
              <table className="table">
                <tbody>
                  {expiring.slice(0, 12).map((e, i) => (
                    <tr key={i}>
                      <td>
                        <Link href={e.entity === 'driver' ? '/ops/drivers' : '/ops/fleet'} className="underline underline-offset-4">
                          {e.label}
                        </Link>
                      </td>
                      <td>{t.has(`what.${e.what}` as 'what.license') ? t(`what.${e.what}` as 'what.license') : e.what}</td>
                      <td className="text-right">
                        <span className={`badge ${e.date < today ? 'badge-red' : 'badge-amber'}`}>{formatDate(e.date, locale)}</span>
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

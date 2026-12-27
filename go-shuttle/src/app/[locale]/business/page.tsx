import { eq } from 'drizzle-orm';
import { getTranslations } from 'next-intl/server';
import { PageTitle, Panel, Stat } from '@/components/app/ui';
import { BookingsTable } from '@/components/portal/bookings-table';
import { Link } from '@/i18n/navigation';
import { requirePage } from '@/server/auth/guard';
import { companyCan } from '@/server/auth/permissions';
import { companyExposureCents } from '@/server/booking/service';
import { companyBookings } from '@/server/business/service';
import { getDb } from '@/server/db';
import { companies } from '@/server/db/schema';
import { companyStatistics } from '@/server/reporting/stats';
import { formatMoney } from '@/shared/money';

export default async function Page({ params }: { params: Promise<{ locale: 'de' | 'en' }> }) {
  const { locale } = await params;
  const session = await requirePage(locale, 'business.access');
  const t = await getTranslations('business');
  const company = session.user.company;
  if (!company || company.status !== 'active') {
    return (
      <>
        <PageTitle title={company?.name ?? t('nav.dashboard')} />
        <p className="border-l-2 border-warn bg-warn/10 p-4 text-warn">{t('pending')}</p>
      </>
    );
  }
  const viewAll = companyCan(company.role, 'bookings.viewAll');
  const [recent, [row]] = await Promise.all([
    companyBookings(company.id, { onlyUserId: viewAll ? null : session.user.id, limit: 8 }),
    getDb().select().from(companies).where(eq(companies.id, company.id)),
  ]);
  const stats = companyCan(company.role, 'statistics.view') ? await companyStatistics(company.id, 1) : null;
  const balance = companyCan(company.role, 'invoices.view') ? await companyExposureCents(company.id) : null;
  return (
    <>
      <PageTitle title={company.name}>
        <Link href="/business/book" className="btn btn-primary">
          {t('nav.book')}
        </Link>
      </PageTitle>
      <div className="mb-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {stats && <Stat label={t('ridesMonth')} value={stats.months[0]!.rides} />}
        {stats && <Stat label={t('volumeMonth')} value={formatMoney(stats.months[0]!.grossCents, locale)} />}
        {balance != null && <Stat label={t('openBalance')} value={formatMoney(balance, locale)} hint={`${t('creditLimit')}: ${formatMoney(row!.creditLimitCents, locale)}`} />}
        <Stat label={t('costCenter')} value={stats?.costCenters.length ?? '—'} hint={t('terms', { days: row!.paymentTermsDays, discount: row!.discountPercent })} />
      </div>
      <Panel title={t('recent')}>
        <BookingsTable rows={recent} base="/business/bookings/[reference]" locale={locale} empty="—" showCostCenter />
      </Panel>
    </>
  );
}

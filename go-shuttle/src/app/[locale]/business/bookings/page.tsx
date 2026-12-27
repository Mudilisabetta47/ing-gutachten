import { getTranslations } from 'next-intl/server';
import { PageTitle, Panel } from '@/components/app/ui';
import { BookingsTable } from '@/components/portal/bookings-table';
import { companyCan } from '@/server/auth/permissions';
import { companyBookings } from '@/server/business/service';
import { requireCompanyPage } from '@/server/business/page';
import { addDays, berlinDayStart } from '@/shared/time';

const DAY = /^\d{4}-\d{2}-\d{2}$/;

export default async function Page({ params, searchParams }: { params: Promise<{ locale: 'de' | 'en' }>; searchParams: Promise<{ from?: string; to?: string }> }) {
  const { locale } = await params;
  const { session, company } = await requireCompanyPage(locale);
  const t = await getTranslations('business');
  const a = await getTranslations('app');
  const q = await searchParams;
  const from = q.from && DAY.test(q.from) ? q.from : '';
  const to = q.to && DAY.test(q.to) ? q.to : '';
  const rows = await companyBookings(company.id, {
    from: from ? berlinDayStart(from) : undefined,
    to: to ? berlinDayStart(addDays(to, 1)) : undefined,
    onlyUserId: companyCan(company.role, 'bookings.viewAll') ? null : session.user.id,
  });
  const exportQuery = `locale=${locale}${from ? `&from=${from}` : ''}${to ? `&to=${to}` : ''}`;
  return (
    <>
      <PageTitle title={t('nav.bookings')}>
        <a className="btn btn-secondary btn-sm" href={`/api/business/export?format=csv&${exportQuery}`}>
          {t('exportCsv')}
        </a>
        <a className="btn btn-secondary btn-sm" href={`/api/business/export?format=pdf&${exportQuery}`}>
          {t('exportPdf')}
        </a>
      </PageTitle>
      <Panel>
        <form className="mb-4 flex flex-wrap items-end gap-3" method="get">
          <label>
            <span className="label">{t('from')}</span>
            <input type="date" name="from" defaultValue={from} className="input" />
          </label>
          <label>
            <span className="label">{t('to')}</span>
            <input type="date" name="to" defaultValue={to} className="input" />
          </label>
          <button className="btn btn-secondary">{a('filter')}</button>
        </form>
        <BookingsTable rows={rows} base="/business/bookings/[reference]" locale={locale} empty="—" showCostCenter />
      </Panel>
    </>
  );
}

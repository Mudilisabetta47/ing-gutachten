import { and, desc, eq, ilike, or } from 'drizzle-orm';
import { getTranslations } from 'next-intl/server';
import { Empty, PageTitle, Panel, TableWrap } from '@/components/app/ui';
import { statusTone } from '@/components/ui/status-badge';
import { Link } from '@/i18n/navigation';
import { requirePage } from '@/server/auth/guard';
import { getDb } from '@/server/db';
import { bookings, companies } from '@/server/db/schema';
import { formatMoney } from '@/shared/money';
import { formatDateTime } from '@/shared/time';

const STATUSES = bookings.status.enumValues;

export default async function Page({ params, searchParams }: { params: Promise<{ locale: 'de' | 'en' }>; searchParams: Promise<{ q?: string; status?: string }> }) {
  const { locale } = await params;
  await requirePage(locale, 'ops.bookings');
  const t = await getTranslations('ops.bookings');
  const c = await getTranslations('common');
  const a = await getTranslations('app');
  const q = await searchParams;
  const status = STATUSES.find((s) => s === q.status);
  const term = q.q?.trim().slice(0, 80);
  const like = term ? `%${term.replace(/[%_\\]/g, '\\$&')}%` : null;
  const rows = await getDb()
    .select({ booking: bookings, company: companies.name })
    .from(bookings)
    .leftJoin(companies, eq(companies.id, bookings.companyId))
    .where(and(status ? eq(bookings.status, status) : undefined, like ? or(ilike(bookings.reference, like), ilike(bookings.contactName, like), ilike(bookings.contactEmail, like), ilike(companies.name, like)) : undefined))
    .orderBy(desc(bookings.createdAt))
    .limit(200);
  return (
    <>
      <PageTitle title={(await getTranslations('ops.nav'))('bookings')}>
        <Link href="/ops/bookings/new" className="btn btn-primary btn-sm">
          {t('newBooking')}
        </Link>
      </PageTitle>
      <Panel>
        <form method="get" className="mb-4 flex flex-wrap gap-2">
          <input name="q" type="search" className="input max-w-xs" defaultValue={term} placeholder={t('search')} aria-label={t('search')} />
          <select name="status" className="input max-w-56" defaultValue={status ?? ''} aria-label={t('all')}>
            <option value="">{t('all')}</option>
            {STATUSES.map((s) => (
              <option key={s} value={s}>
                {c(`bookingStatus.${s}`)}
              </option>
            ))}
          </select>
          <button className="btn btn-secondary">{a('filter')}</button>
        </form>
        {rows.length === 0 ? (
          <Empty>{c('state.empty')}</Empty>
        ) : (
          <TableWrap>
            <table className="table">
              <thead>
                <tr>
                  <th>#</th>
                  <th>{t('pickup')}</th>
                  <th>{t('customer')}</th>
                  <th>{t('route')}</th>
                  <th>Status</th>
                  <th className="text-right">{t('total')}</th>
                </tr>
              </thead>
              <tbody>
                {rows.map(({ booking: b, company }) => (
                  <tr key={b.id}>
                    <td>
                      <Link href={{ pathname: '/ops/bookings/[id]', params: { id: b.id } }} className="font-medium text-royal-500 underline underline-offset-4">
                        {b.reference}
                      </Link>
                    </td>
                    <td className="whitespace-nowrap">{formatDateTime(b.pickupAt, locale)}</td>
                    <td>
                      {b.contactName}
                      {company && <span className="block text-muted">{company}</span>}
                    </td>
                    <td className="min-w-64">
                      {b.pickup.address}
                      <span className="block text-muted">{b.dropoff?.address ?? `${b.durationHours} h`}</span>
                    </td>
                    <td>
                      <span className={`badge ${statusTone(b.status)}`}>{c(`bookingStatus.${b.status}`)}</span>
                      {b.cancellationRequestedAt && b.status !== 'cancelled' && <span className="badge badge-red mt-1">{t('requested')}</span>}
                    </td>
                    <td className="whitespace-nowrap text-right">{b.grossCents != null ? formatMoney(b.grossCents, locale) : c('state.onRequest')}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </TableWrap>
        )}
      </Panel>
    </>
  );
}

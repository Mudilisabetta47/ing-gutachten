import { desc, eq } from 'drizzle-orm';
import { getTranslations } from 'next-intl/server';
import { Empty, PageTitle, Panel, TableWrap } from '@/components/app/ui';
import { MarkPaidButton, StatementButton } from '@/components/ops/misc-actions';
import { statusTone } from '@/components/ui/status-badge';
import { requirePage } from '@/server/auth/guard';
import { getDb } from '@/server/db';
import { companies, invoices } from '@/server/db/schema';
import { formatMoney } from '@/shared/money';
import { addDays, berlinParts, formatDate } from '@/shared/time';

export default async function Page({ params }: { params: Promise<{ locale: 'de' | 'en' }> }) {
  const { locale } = await params;
  await requirePage(locale, 'ops.finance');
  const t = await getTranslations('account');
  const c = await getTranslations('common');
  const rows = await getDb().select({ i: invoices, company: companies.name }).from(invoices).leftJoin(companies, eq(companies.id, invoices.companyId)).orderBy(desc(invoices.issuedAt)).limit(300);
  const lastMonth = addDays(`${berlinParts(new Date()).isoDate.slice(0, 7)}-01`, -1).slice(0, 7);
  return (
    <>
      <PageTitle title={(await getTranslations('ops.nav'))('invoices')} />
      <Panel className="mb-6">
        <StatementButton defaultMonth={lastMonth} />
      </Panel>
      <Panel>
        {rows.length === 0 ? (
          <Empty>{c('state.empty')}</Empty>
        ) : (
          <TableWrap>
            <table className="table">
              <thead>
                <tr>
                  <th>{t('number')}</th>
                  <th>{t('type')}</th>
                  <th>{c('fields.name')}</th>
                  <th>{t('issued')}</th>
                  <th>{t('due')}</th>
                  <th>{t('status')}</th>
                  <th className="text-right">{t('amount')}</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {rows.map(({ i, company }) => (
                  <tr key={i.id}>
                    <td>
                      <a href={`/api/invoices/${i.id}/pdf`} className="font-medium text-royal-500 underline underline-offset-4">
                        {i.number}
                      </a>
                    </td>
                    <td>{t(`invoiceTypes.${i.type}`)}</td>
                    <td>{company ?? i.recipient.name ?? i.recipient.email}</td>
                    <td>{formatDate(i.issuedAt, locale)}</td>
                    <td>{i.dueAt ? formatDate(i.dueAt, locale) : '—'}</td>
                    <td>
                      <span className={`badge ${statusTone(i.status)}`}>{t(`invoiceStatus.${i.status}`)}</span>
                    </td>
                    <td className="whitespace-nowrap text-right">{formatMoney(i.grossCents, locale)}</td>
                    <td className="text-right">{i.status === 'issued' && i.type !== 'credit_note' && <MarkPaidButton id={i.id} />}</td>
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

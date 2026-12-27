import { getTranslations } from 'next-intl/server';
import { Empty, TableWrap } from '../app/ui';
import { statusTone } from '@/shared/status-tone';
import type { invoices } from '@/server/db/schema';
import { formatMoney } from '@/shared/money';
import { formatDate } from '@/shared/time';

export async function InvoiceTable({ rows, locale }: { rows: (typeof invoices.$inferSelect)[]; locale: 'de' | 'en' }) {
  const t = await getTranslations('account');
  const c = await getTranslations('common');
  if (!rows.length) return <Empty>{c('state.empty')}</Empty>;
  return (
    <TableWrap>
      <table className="table">
        <thead>
          <tr>
            <th>{t('number')}</th>
            <th>{t('type')}</th>
            <th>{t('issued')}</th>
            <th>{t('due')}</th>
            <th>{t('status')}</th>
            <th className="text-right">{t('amount')}</th>
            <th>PDF</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((i) => (
            <tr key={i.id}>
              <td className="whitespace-nowrap font-medium">{i.number}</td>
              <td>{t(`invoiceTypes.${i.type}`)}</td>
              <td>{formatDate(i.issuedAt, locale)}</td>
              <td>{i.dueAt ? formatDate(i.dueAt, locale) : '—'}</td>
              <td>
                <span className={`badge ${statusTone(i.status)}`}>{t(`invoiceStatus.${i.status}`)}</span>
              </td>
              <td className="whitespace-nowrap text-right">{formatMoney(i.grossCents, locale)}</td>
              <td>
                <a className="text-royal-500 underline underline-offset-4" href={`/api/invoices/${i.id}/pdf`}>
                  {c('actions.download')}
                </a>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </TableWrap>
  );
}

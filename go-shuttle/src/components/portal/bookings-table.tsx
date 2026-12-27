import { getTranslations } from 'next-intl/server';
import { Empty, TableWrap } from '../app/ui';
import { statusTone } from '@/shared/status-tone';
import { Link } from '@/i18n/navigation';
import type { bookings } from '@/server/db/schema';
import { formatMoney } from '@/shared/money';
import { formatDateTime } from '@/shared/time';

type Row = { booking: typeof bookings.$inferSelect; costCenter?: string | null };

export async function BookingsTable({ rows, base, locale, empty, showCostCenter }: { rows: Row[]; base: '/account/bookings/[reference]' | '/business/bookings/[reference]'; locale: 'de' | 'en'; empty: string; showCostCenter?: boolean }) {
  const t = await getTranslations('common');
  const b = await getTranslations('business');
  const a = await getTranslations('account');
  if (!rows.length) return <Empty>{empty}</Empty>;
  return (
    <TableWrap>
      <table className="table">
        <thead>
          <tr>
            <th>{a('number')}</th>
            <th>{t('fields.date')}</th>
            <th>{b('from')} – {b('to')}</th>
            <th>{b('passenger')}</th>
            {showCostCenter && <th>{b('costCenter')}</th>}
            <th>{a('status')}</th>
            <th className="text-right">{a('amount')}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(({ booking, costCenter }) => (
            <tr key={booking.id}>
              <td>
                <Link href={{ pathname: base, params: { reference: booking.reference } }} className="font-medium text-royal-500 underline underline-offset-4">
                  {booking.reference}
                </Link>
              </td>
              <td className="whitespace-nowrap">{formatDateTime(booking.pickupAt, locale)}</td>
              <td className="min-w-56">
                {booking.pickup.address}
                <span className="block text-muted">{booking.dropoff?.address ?? `${booking.durationHours} h`}</span>
              </td>
              <td>{booking.passengerName ?? booking.contactName}</td>
              {showCostCenter && <td>{costCenter ?? '—'}</td>}
              <td>
                <span className={`badge ${statusTone(booking.status)}`}>{t(`bookingStatus.${booking.status}`)}</span>
              </td>
              <td className="whitespace-nowrap text-right">{booking.grossCents != null ? formatMoney(booking.grossCents, locale) : t('state.onRequest')}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </TableWrap>
  );
}

/** Revenue figures for the management view. Rides count in the month they take place. */
import { sql } from 'drizzle-orm';
import { addDays, berlinDayStart, berlinParts } from '@/shared/time';
import { getDb } from '../db';

const months = (current: string, count: number) => {
  const list = [current];
  for (let i = 1; i < count; i++) list.unshift(addDays(`${list[0]}-01`, -1).slice(0, 7));
  return list;
};

export async function revenueReport(now = new Date()) {
  const db = getDb();
  const window = months(berlinParts(now).isoDate.slice(0, 7), 12);
  const from = berlinDayStart(`${window[0]}-01`);
  const to = berlinDayStart(`${addDays(`${window.at(-1)}-28`, 7).slice(0, 7)}-01`);
  const earned = sql`case when b.status in ('confirmed','completed') then b.gross_cents else coalesce(b.cancellation_fee_cents, 0) end`;
  const counted = sql`b.pickup_at >= ${from} and b.pickup_at < ${to} and (b.status in ('confirmed','completed') or coalesce(b.cancellation_fee_cents,0) > 0)`;

  const [byMonth, byClass, bySource, totals, receivables, vouchers] = await Promise.all([
    db.execute<{ month: string; gross: number; rides: number }>(sql`select to_char(b.pickup_at at time zone 'Europe/Berlin', 'YYYY-MM') as month, coalesce(sum(${earned}),0)::int as gross, count(*) filter (where b.status in ('confirmed','completed'))::int as rides from bookings b where ${counted} group by 1`),
    db.execute<{ name: string; gross: number; rides: number }>(sql`select c.name->>'de' as name, coalesce(sum(${earned}),0)::int as gross, count(*)::int as rides from bookings b join vehicle_classes c on c.id = b.vehicle_class_id where ${counted} group by 1 order by 2 desc`),
    db.execute<{ source: string; gross: number; rides: number }>(sql`select b.source, coalesce(sum(${earned}),0)::int as gross, count(*)::int as rides from bookings b where ${counted} group by 1 order by 2 desc`),
    db.execute<{ orders: number; cancelled: number; avg: number }>(sql`select count(*)::int as orders, count(*) filter (where b.status = 'cancelled')::int as cancelled, coalesce(avg(b.gross_cents) filter (where b.status in ('confirmed','completed')),0)::int as avg from bookings b where b.created_at >= ${new Date(now.getTime() - 90 * 86_400_000)}`),
    db.execute<{ open: number; overdue: number }>(sql`select coalesce(sum(gross_cents - paid_by_voucher_cents) filter (where status = 'issued' and type <> 'credit_note'),0)::int as open, coalesce(sum(gross_cents - paid_by_voucher_cents) filter (where status = 'issued' and type <> 'credit_note' and due_at < ${now}),0)::int as overdue from invoices`),
    db.execute<{ balance: number; count: number }>(sql`select coalesce(sum(balance_cents),0)::int as balance, count(*)::int as count from discount_codes where kind = 'voucher' and active and balance_cents > 0`),
  ]);
  const found = new Map(byMonth.rows.map((r) => [r.month, r]));
  return {
    months: window.map((month) => ({ month, grossCents: found.get(month)?.gross ?? 0, rides: found.get(month)?.rides ?? 0 })),
    classes: byClass.rows,
    sources: bySource.rows,
    last90: totals.rows[0]!,
    receivables: receivables.rows[0]!,
    vouchers: vouchers.rows[0]!,
  };
}

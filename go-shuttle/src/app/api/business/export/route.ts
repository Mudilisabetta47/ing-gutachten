import { NextResponse } from 'next/server';
import { z } from 'zod';
import { companyBookings, requireCompany } from '@/server/business/service';
import { companyCan } from '@/server/auth/permissions';
import { route } from '@/server/http/route';
import { tablePdf, toCsv } from '@/server/reporting/export';
import { formatMoney } from '@/shared/money';
import { addDays, berlinDayStart, formatDateTime } from '@/shared/time';

const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const query = z.object({ format: z.enum(['csv', 'pdf']), from: day.optional(), to: day.optional(), locale: z.enum(['de', 'en']).default('de') });

export const GET = route({ auth: 'business.access', limit: { name: 'export', max: 20, windowSeconds: 600 } }, async ({ req, session }) => {
  const company = requireCompany(session!);
  const q = query.parse(Object.fromEntries(req.nextUrl.searchParams));
  const rows = await companyBookings(company.id, {
    from: q.from ? berlinDayStart(q.from) : undefined,
    to: q.to ? berlinDayStart(addDays(q.to, 1)) : undefined,
    onlyUserId: companyCan(company.role, 'bookings.viewAll') ? null : session!.user.id,
    limit: 5000,
  });
  const de = q.locale === 'de';
  const header = de ? ['Buchung', 'Abholung', 'Von', 'Nach', 'Fahrgast', 'Kostenstelle', 'Status', 'Netto', 'USt', 'Brutto'] : ['Booking', 'Pickup', 'From', 'To', 'Passenger', 'Cost centre', 'Status', 'Net', 'VAT', 'Gross'];
  const money = (c: number | null) => (c == null ? '' : q.format === 'csv' ? (c / 100).toFixed(2).replace('.', de ? ',' : '.') : formatMoney(c, q.locale));
  const table = rows.map(({ booking: b, costCenter }) => [b.reference, formatDateTime(b.pickupAt, q.locale), b.pickup.address, b.dropoff?.address ?? `${b.durationHours ?? ''} h`, b.passengerName ?? b.contactName, costCenter ?? '', b.status, money(b.netCents), money(b.vatCents), money(b.grossCents)]);
  const name = `go-shuttle-${de ? 'fahrten' : 'rides'}`;
  if (q.format === 'csv') {
    return new NextResponse(toCsv(header, table), { headers: { 'content-type': 'text/csv; charset=utf-8', 'content-disposition': `attachment; filename="${name}.csv"`, 'cache-control': 'private, no-store' } });
  }
  const pdf = await tablePdf(de ? 'Fahrtenübersicht' : 'Ride report', header, table, [62, 92, 118, 118, 80, 62, 70, 52, 48, 58]);
  return new NextResponse(new Uint8Array(pdf), { headers: { 'content-type': 'application/pdf', 'content-disposition': `attachment; filename="${name}.pdf"`, 'cache-control': 'private, no-store' } });
});

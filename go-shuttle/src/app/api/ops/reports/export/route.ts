import { and, asc, eq, gte, lt } from 'drizzle-orm';
import { z } from 'zod';
import { audit } from '@/server/audit';
import { getDb } from '@/server/db';
import { bookings, companies, invoices, vehicleClasses } from '@/server/db/schema';
import { route } from '@/server/http/route';
import { toCsv } from '@/server/reporting/export';
import { amountDue } from '@/shared/amounts';
import { addDays, berlinDayStart, berlinParts } from '@/shared/time';

const query = z.object({ type: z.enum(['invoices', 'bookings']), month: z.string().regex(/^\d{4}-\d{2}$/) });
const money = (cents: number | null) => (cents == null ? '' : (cents / 100).toFixed(2).replace('.', ','));
const day = (d: Date | null) => (d ? berlinParts(d).isoDate : '');

/** Monthly lists for the accountant: invoices by issue date, bookings by ride date. */
export const GET = route({ auth: 'ops.finance', limit: { name: 'export', max: 30, windowSeconds: 600 } }, async ({ req, session, ip }) => {
  const q = query.parse(Object.fromEntries(req.nextUrl.searchParams));
  const from = berlinDayStart(`${q.month}-01`);
  const to = berlinDayStart(`${addDays(`${q.month}-28`, 7).slice(0, 7)}-01`);
  const db = getDb();
  let csv: string;
  if (q.type === 'invoices') {
    const rows = await db.select().from(invoices).where(and(gte(invoices.issuedAt, from), lt(invoices.issuedAt, to))).orderBy(asc(invoices.number));
    csv = toCsv(
      ['Nummer', 'Art', 'Datum', 'Empfänger', 'USt-IdNr', 'Netto', 'USt', 'Brutto', 'Gutschein', 'Status', 'Fällig', 'Bezahlt am'],
      rows.map((i) => [i.number, i.type, day(i.issuedAt), i.recipient.company ?? i.recipient.name ?? '', i.recipient.vatId ?? '', money(i.netCents), money(i.vatCents), money(i.grossCents), money(i.paidByVoucherCents), i.status, day(i.dueAt), day(i.paidAt)]),
    );
  } else {
    const rows = await db
      .select({ b: bookings, vehicle: vehicleClasses.name, company: companies.name })
      .from(bookings)
      .innerJoin(vehicleClasses, eq(vehicleClasses.id, bookings.vehicleClassId))
      .leftJoin(companies, eq(companies.id, bookings.companyId))
      .where(and(gte(bookings.pickupAt, from), lt(bookings.pickupAt, to)))
      .orderBy(asc(bookings.pickupAt));
    csv = toCsv(
      ['Buchung', 'Fahrtdatum', 'Status', 'Kunde', 'Firma', 'Klasse', 'Netto', 'USt', 'Brutto', 'Gutschein', 'Zahlbetrag', 'Zahlungsart', 'Zahlungsstatus', 'Stornogebühr', 'Quelle'],
      rows.map(({ b, vehicle, company }) => [b.reference, day(b.pickupAt), b.status, b.contactName, company ?? '', vehicle.de, money(b.netCents), money(b.vatCents), money(b.grossCents), money(b.voucherCents), money(amountDue(b)), b.paymentMethod, b.paymentStatus, money(b.cancellationFeeCents), b.source]),
    );
  }
  await audit({ actorUserId: session!.user.id, action: 'report.exported', entity: 'report', entityId: `${q.type}:${q.month}`, ip });
  return new Response(csv, { headers: { 'content-type': 'text/csv; charset=utf-8', 'content-disposition': `attachment; filename="go-shuttle-${q.type}-${q.month}.csv"`, 'cache-control': 'no-store' } });
});

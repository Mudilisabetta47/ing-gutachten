import { and, eq, inArray, isNull, sql } from 'drizzle-orm';
import { addDays, berlinDayStart, berlinParts, formatDate } from '@/shared/time';
import { formatMoney, splitGross } from '@/shared/money';
import { getProviderSettings } from '../content/queries';
import { getDb, type DbOrTx } from '../db';
import { bookings, companies, invoiceCounters, invoices, type BillingAddress, type InvoiceLine } from '../db/schema';
import { env } from '../env';
import { notFound } from '../http/errors';
import { enqueueNotification } from '../notifications/outbox';
import { getFile, putFile } from '../storage';
import { renderInvoicePdf } from './pdf';

type Booking = typeof bookings.$inferSelect;
export type Invoice = typeof invoices.$inferSelect;

/** Gapless per-year numbering: the counter row is locked until the transaction ends. */
export async function nextInvoiceNumber(tx: DbOrTx, series: 'RE' | 'SR', issuedAt = new Date()) {
  const year = Number(berlinParts(issuedAt).isoDate.slice(0, 4));
  const [row] = await tx
    .insert(invoiceCounters)
    .values({ year, series, lastNumber: 1 })
    .onConflictDoUpdate({ target: [invoiceCounters.year, invoiceCounters.series], set: { lastNumber: sql`${invoiceCounters.lastNumber} + 1` } })
    .returning();
  return `${series}-${year}-${String(row!.lastNumber).padStart(6, '0')}`;
}

function bookingLine(booking: Booking, locale: string): InvoiceLine {
  const net = booking.netCents ?? 0;
  const route = booking.dropoff ? `${booking.pickup.address} → ${booking.dropoff.address}` : `${booking.pickup.address} (${booking.durationHours} h)`;
  return {
    description: `${locale === 'de' ? 'Fahrt' : 'Ride'} ${booking.reference}, ${formatDate(booking.pickupAt, locale)}: ${route}`,
    quantity: 1,
    unitNetCents: net,
    netCents: net,
    vatRatePercent: booking.vatRatePercent ?? 19,
  };
}

async function recipientFor(booking: Booking, db: DbOrTx): Promise<BillingAddress & { email: string }> {
  if (booking.companyId) {
    const [company] = await db.select().from(companies).where(eq(companies.id, booking.companyId));
    if (company) {
      return { company: company.name, street: company.address?.street ?? '', zip: company.address?.zip ?? '', city: company.address?.city ?? '', country: company.address?.country ?? 'DE', vatId: company.vatId ?? undefined, email: company.billingEmail };
    }
  }
  const a = booking.billingAddress;
  return { company: a?.company, name: a?.name ?? booking.contactName, street: a?.street ?? '', zip: a?.zip ?? '', city: a?.city ?? '', country: a?.country ?? 'DE', vatId: a?.vatId, email: booking.contactEmail };
}

async function insertInvoice(tx: DbOrTx, values: Omit<typeof invoices.$inferInsert, 'number'>, series: 'RE' | 'SR' = 'RE') {
  const number = await nextInvoiceNumber(tx, series, values.issuedAt);
  const [invoice] = await tx.insert(invoices).values({ ...values, number }).returning();
  await enqueueNotification(
    {
      template: 'invoice_issued',
      to: values.recipient.email,
      locale: values.locale ?? 'de',
      data: {
        number,
        price: formatMoney(values.grossCents, values.locale ?? 'de'),
        due: values.status === 'paid' || !values.dueAt ? '' : formatDate(values.dueAt, values.locale ?? 'de'),
        url: values.companyId ? `${env().APP_URL}/business/invoices` : `${env().APP_URL}/account/invoices`,
      },
    },
    tx,
  );
  return invoice!;
}

/** The original invoice of a booking (supplements carry a related invoice). */
export async function originalInvoice(bookingId: string, tx: DbOrTx = getDb()): Promise<Invoice | null> {
  const [own] = await tx.select().from(invoices).where(and(eq(invoices.bookingId, bookingId), eq(invoices.type, 'invoice'), isNull(invoices.relatedInvoiceId)));
  if (own) return own;
  const [statement] = await tx.select().from(invoices).where(and(eq(invoices.type, 'statement'), sql`${invoices.bookingIds} @> jsonb_build_array(${bookingId}::text)`));
  return statement ?? null;
}

/** One invoice per booking; calling it again returns the existing one. */
export async function invoiceBooking(booking: Booking, opts: { paid: boolean }, tx: DbOrTx = getDb()): Promise<Invoice | null> {
  if (booking.grossCents == null) return null;
  const existing = await originalInvoice(booking.id, tx);
  if (existing) return existing;
  const [company] = booking.companyId ? await tx.select().from(companies).where(eq(companies.id, booking.companyId)) : [];
  const issuedAt = new Date();
  return insertInvoice(tx, {
    type: 'invoice',
    status: opts.paid ? 'paid' : 'issued',
    bookingId: booking.id,
    bookingIds: [booking.id],
    companyId: booking.companyId,
    userId: booking.userId,
    recipient: await recipientFor(booking, tx),
    lines: [bookingLine(booking, booking.locale)],
    netCents: booking.netCents!,
    vatCents: booking.vatCents!,
    grossCents: booking.grossCents,
    paidByVoucherCents: booking.voucherCents,
    locale: booking.locale,
    issuedAt,
    dueAt: opts.paid ? null : new Date(issuedAt.getTime() + (company?.paymentTermsDays ?? 14) * 86_400_000),
    paidAt: opts.paid ? issuedAt : null,
  });
}

/** Reverses (part of) an invoice when a paid or invoiced ride is cancelled or reduced. */
export async function creditNote(original: Invoice, grossCents: number, tx: DbOrTx, bookingId: string | null = original.bookingId) {
  const rate = original.lines[0]?.vatRatePercent ?? 19;
  const { netCents, vatCents } = splitGross(grossCents, rate);
  return insertInvoice(tx, {
    type: 'credit_note',
    status: 'issued',
    bookingId,
    bookingIds: bookingId ? [bookingId] : original.bookingIds,
    companyId: original.companyId,
    userId: original.userId,
    relatedInvoiceId: original.id,
    recipient: original.recipient,
    lines: [{ description: `${original.locale === 'de' ? 'Gutschrift zu Rechnung' : 'Credit for invoice'} ${original.number}`, quantity: 1, unitNetCents: -netCents, netCents: -netCents, vatRatePercent: rate }],
    netCents: -netCents,
    vatCents: -vatCents,
    grossCents: -grossCents,
    locale: original.locale,
    issuedAt: new Date(),
  });
}

/** Bills a later surcharge (waiting time, price correction) on its own invoice. */
export async function supplementInvoice(original: Invoice, booking: Booking, grossCents: number, reason: string, tx: DbOrTx) {
  const rate = booking.vatRatePercent ?? 19;
  const { netCents, vatCents } = splitGross(grossCents, rate);
  const [company] = booking.companyId ? await tx.select().from(companies).where(eq(companies.id, booking.companyId)) : [];
  const issuedAt = new Date();
  return insertInvoice(tx, {
    type: 'invoice',
    status: 'issued',
    bookingId: booking.id,
    bookingIds: [booking.id],
    companyId: booking.companyId,
    userId: booking.userId,
    relatedInvoiceId: original.id,
    recipient: original.recipient,
    lines: [{ description: `${booking.locale === 'de' ? 'Nachberechnung' : 'Supplement'} ${booking.reference}: ${reason}`, quantity: 1, unitNetCents: netCents, netCents, vatRatePercent: rate }],
    netCents,
    vatCents,
    grossCents,
    locale: original.locale,
    issuedAt,
    dueAt: new Date(issuedAt.getTime() + (company?.paymentTermsDays ?? 14) * 86_400_000),
  });
}

/**
 * Consolidated monthly statement: all completed (or fee-bearing cancelled)
 * invoice-method rides of the month that are not invoiced yet.
 */
export async function createMonthlyStatement(companyId: string, month: string /* YYYY-MM */) {
  const periodStart = `${month}-01`;
  const next = addDays(periodStart, 32).slice(0, 7);
  const periodEnd = addDays(`${next}-01`, -1);
  const from = berlinDayStart(periodStart);
  const to = berlinDayStart(`${next}-01`);

  return getDb().transaction(async (tx) => {
    const [company] = await tx.select().from(companies).where(eq(companies.id, companyId)).for('update');
    if (!company) throw notFound();
    const rides = await tx
      .select()
      .from(bookings)
      .where(
        and(
          eq(bookings.companyId, companyId),
          eq(bookings.paymentMethod, 'invoice'),
          inArray(bookings.status, ['completed', 'cancelled']),
          sql`${bookings.pickupAt} >= ${from} and ${bookings.pickupAt} < ${to}`,
          sql`not exists (select 1 from invoices i where i.booking_ids @> jsonb_build_array(${bookings.id}::text))`,
        ),
      )
      .orderBy(bookings.pickupAt);

    // For a cancelled ride, voucher credit already used towards the fee is not billed again.
    const fee = (b: Booking) => Math.max(0, (b.cancellationFeeCents ?? 0) - b.voucherCents);
    const billable = rides.filter((b) => (b.status === 'completed' ? (b.grossCents ?? 0) > 0 : fee(b) > 0));
    if (!billable.length) return null;

    const lines = billable.map((b): InvoiceLine => {
      if (b.status === 'completed') return bookingLine(b, 'de');
      const { netCents } = splitGross(fee(b), b.vatRatePercent ?? 19);
      return { description: `Stornogebühr ${b.reference}, ${formatDate(b.pickupAt, 'de')}`, quantity: 1, unitNetCents: netCents, netCents, vatRatePercent: b.vatRatePercent ?? 19 };
    });
    const grossCents = billable.reduce((sum, b) => sum + (b.status === 'completed' ? b.grossCents! : fee(b)), 0);
    const paidByVoucherCents = billable.reduce((sum, b) => sum + (b.status === 'completed' ? b.voucherCents : 0), 0);
    const netCents = lines.reduce((sum, x) => sum + x.netCents, 0);
    const issuedAt = new Date();
    return insertInvoice(
      tx,
      {
        type: 'statement',
        status: 'issued',
        companyId,
        bookingIds: billable.map((b) => b.id),
        periodStart,
        periodEnd,
        recipient: { company: company.name, street: company.address?.street ?? '', zip: company.address?.zip ?? '', city: company.address?.city ?? '', country: company.address?.country ?? 'DE', vatId: company.vatId ?? undefined, email: company.billingEmail },
        lines,
        netCents,
        vatCents: grossCents - netCents,
        grossCents,
        paidByVoucherCents,
        locale: 'de',
        issuedAt,
        dueAt: new Date(issuedAt.getTime() + company.paymentTermsDays * 86_400_000),
      },
      'SR',
    );
  });
}

export async function runMonthlyStatements(month: string) {
  const list = await getDb().select().from(companies).where(and(eq(companies.monthlyStatement, true), eq(companies.invoiceEnabled, true)));
  const created: Invoice[] = [];
  for (const company of list) {
    const statement = await createMonthlyStatement(company.id, month);
    if (statement) created.push(statement);
  }
  return created;
}

export async function markInvoicePaid(id: string, tx: DbOrTx = getDb()) {
  await tx.update(invoices).set({ status: 'paid', paidAt: new Date() }).where(and(eq(invoices.id, id), eq(invoices.status, 'issued')));
}

/** Returns the PDF, rendering and archiving it on first access. */
export async function invoicePdf(invoice: Invoice): Promise<Buffer> {
  if (invoice.pdfKey) return getFile(invoice.pdfKey);
  const pdf = Buffer.from(await renderInvoicePdf(invoice, await getProviderSettings()));
  const key = await putFile('invoices', pdf);
  await getDb().update(invoices).set({ pdfKey: key }).where(and(eq(invoices.id, invoice.id), isNull(invoices.pdfKey)));
  return pdf;
}


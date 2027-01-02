/**
 * Changes to an agreed price: manual corrections, waiting time and changed
 * journeys. One place settles the money side (invoice, credit note, refund).
 */
import { and, asc, desc, eq, inArray, sql } from 'drizzle-orm';
import { formatMoney, splitGross } from '@/shared/money';
import { audit } from '../audit';
import { getPricingSettings, getProviderSettings, isPlaceholder } from '../content/queries';
import { getDb, type DbOrTx } from '../db';
import { airports, bookings, discountCodes, payments, priceAdjustments, rides, vehicleClasses, type PriceLine } from '../db/schema';
import { env } from '../env';
import { withinRadius } from '../geo';
import { badRequest, conflict, forbidden, notFound } from '../http/errors';
import { creditNote, originalInvoice, supplementInvoice } from '../invoicing/service';
import { reportError } from '../monitoring';
import { enqueueNotification } from '../notifications/outbox';
import { expireOpenCheckouts, refundBooking } from '../payments/stripe';
import type { Actor } from './context';
import { bookingMailData } from './mail';

type Booking = typeof bookings.$inferSelect;
export type Adjustment = typeof priceAdjustments.$inferSelect;

/** Work that must run once the transaction has committed (provider calls). */
export type AfterCommit = () => Promise<void>;

export async function alertStaff(title: string, body: string, bookingId: string, tx: DbOrTx = getDb()) {
  const provider = await getProviderSettings();
  if (isPlaceholder(provider.email)) return;
  await enqueueNotification({ template: 'staff_alert', to: provider.email, locale: 'de', data: { title, body, url: `${env().APP_URL}/ops/bookings/${bookingId}` } }, tx);
}

/** Card money received for a booking, minus refunds. */
export async function cardPaidCents(bookingId: string, tx: DbOrTx) {
  const rows = await tx
    .select()
    .from(payments)
    .where(and(eq(payments.bookingId, bookingId), eq(payments.provider, 'stripe'), inArray(payments.status, ['paid', 'partially_refunded'])));
  return rows.reduce((sum, p) => sum + p.amountCents - p.refundedCents, 0);
}

/** True once money or a document depends on the price: then only finance may change it. */
export async function moneyMoved(booking: Booking, tx: DbOrTx = getDb()) {
  return ['paid', 'partially_refunded', 'refunded'].includes(booking.paymentStatus) || Boolean(await originalInvoice(booking.id, tx));
}

/**
 * Applies a price difference to a locked booking row: lines and VAT, voucher
 * share, supplement invoice or credit note. Provider calls are returned.
 */
export async function applyDelta(tx: DbOrTx, booking: Booking, delta: number, line: PriceLine): Promise<{ booking: Booking; after: AfterCommit }> {
  if (booking.grossCents == null) throw conflict('invalid_transition');
  if (delta === 0) return { booking, after: async () => {} };
  const gross = booking.grossCents + delta;
  if (gross < 0) throw badRequest('invalid_request');
  const rate = booking.vatRatePercent ?? 19;
  const { netCents, vatCents } = splitGross(gross, rate);

  let voucherCents = booking.voucherCents;
  if (voucherCents > gross && booking.voucherId) {
    await tx.update(discountCodes).set({ balanceCents: sql`${discountCodes.balanceCents} + ${voucherCents - gross}` }).where(eq(discountCodes.id, booking.voucherId));
    voucherCents = gross;
  }
  const [updated] = await tx
    .update(bookings)
    .set({ grossCents: gross, netCents, vatCents, lines: [...booking.lines, line], voucherCents })
    .where(eq(bookings.id, booking.id))
    .returning();

  const invoice = await originalInvoice(booking.id, tx);
  if (invoice && delta > 0) await supplementInvoice(invoice, updated!, delta, line.label[booking.locale === 'de' ? 'de' : 'en'], tx);
  if (invoice && delta < 0) await creditNote(invoice, -delta, tx, booking.id);

  const due = gross - voucherCents;
  const paidByCard = await cardPaidCents(booking.id, tx);
  const refund = Math.max(0, paidByCard - due);
  const unpaidOnline = booking.status === 'pending_payment' && booking.paymentStatus !== 'paid';

  const after: AfterCommit = async () => {
    // An open checkout still carries the old amount.
    if (unpaidOnline) await expireOpenCheckouts(booking.id).catch((error) => reportError(error, { where: 'checkout.expire', bookingId: booking.id }));
    if (refund > 0) {
      try {
        if (!(await refundBooking(booking.id, refund))) await alertStaff(`Erstattung manuell: ${booking.reference}`, `Bitte ${formatMoney(refund, 'de')} manuell erstatten.`, booking.id);
      } catch (error) {
        reportError(error, { where: 'refund', bookingId: booking.id });
        await alertStaff(`Erstattung fehlgeschlagen: ${booking.reference}`, 'Die automatische Erstattung ist fehlgeschlagen. Bitte in Stripe prüfen.', booking.id);
      }
    } else if (delta < 0 && booking.paymentStatus === 'paid' && booking.paymentMethod === 'manual') {
      await alertStaff(`Erstattung manuell: ${booking.reference}`, `Bitte ${formatMoney(-delta, 'de')} manuell erstatten.`, booking.id);
    }
  };
  return { booking: updated!, after };
}

async function lockBooking(tx: DbOrTx, id: string) {
  const [booking] = await tx.select().from(bookings).where(eq(bookings.id, id)).for('update');
  if (!booking) throw notFound();
  return booking;
}

const notifyPriceChange = (booking: Booking, reason: string, delta: number, tx: DbOrTx) =>
  enqueueNotification(
    {
      template: 'price_adjusted',
      to: booking.contactEmail,
      locale: booking.locale,
      data: { ...bookingMailData(booking), reason, difference: formatMoney(delta, booking.locale) },
    },
    tx,
  );

/** Staff sets a new total with a reason. Finance rights once money has moved. */
export async function adjustPrice(bookingId: string, newGrossCents: number, reason: string, actor: Actor, permissions: { finance: boolean }) {
  const { after, booking } = await getDb().transaction(async (tx) => {
    const current = await lockBooking(tx, bookingId);
    if (['cancelled', 'rejected', 'quote_requested'].includes(current.status) || current.grossCents == null) throw conflict('invalid_transition');
    const delta = newGrossCents - current.grossCents;
    if (delta === 0) throw badRequest('price_unchanged');
    if (!permissions.finance && (await moneyMoved(current, tx))) throw forbidden('finance_required');
    const result = await applyDelta(tx, current, delta, { code: 'adjustment', label: { de: 'Preisanpassung', en: 'Price adjustment' }, amountCents: delta });
    await tx.insert(priceAdjustments).values({ bookingId, kind: 'manual', deltaCents: delta, oldGrossCents: current.grossCents, newGrossCents, reason, status: 'applied', createdByUserId: actor.userId, decidedByUserId: actor.userId, decidedAt: new Date() });
    await audit({ actorUserId: actor.userId, action: 'booking.price_changed', entity: 'booking', entityId: bookingId, data: { changes: { grossCents: [current.grossCents, newGrossCents] }, reason }, ip: actor.ip }, tx);
    await notifyPriceChange(result.booking, reason, delta, tx);
    return result;
  });
  await after();
  return booking;
}

/** Approves (bills) or waives a proposed adjustment. */
export async function decideAdjustment(id: string, apply: boolean, actor: Actor, permissions: { finance: boolean }) {
  const { after } = await getDb().transaction(async (tx) => {
    const [row] = await tx.select().from(priceAdjustments).where(eq(priceAdjustments.id, id)).for('update');
    if (!row) throw notFound();
    if (row.status !== 'pending') throw conflict('invalid_transition');
    const booking = await lockBooking(tx, row.bookingId);
    if (apply && !permissions.finance && (await moneyMoved(booking, tx))) throw forbidden('finance_required');
    if (!apply) {
      await tx.update(priceAdjustments).set({ status: 'waived', decidedByUserId: actor.userId, decidedAt: new Date() }).where(eq(priceAdjustments.id, id));
      await audit({ actorUserId: actor.userId, action: 'booking.adjustment_waived', entity: 'booking', entityId: booking.id, data: { adjustment: id, kind: row.kind, deltaCents: row.deltaCents }, ip: actor.ip }, tx);
      return { after: async () => {} };
    }
    return { after: await applyProposal(tx, booking, row, actor) };
  });
  await after();
}

const LABELS: Record<Adjustment['kind'], (minutes: number | null) => PriceLine['label']> = {
  waiting: (m) => ({ de: `Wartezeit ${m ?? 0} Min.`, en: `Waiting time ${m ?? 0} min` }),
  manual: () => ({ de: 'Preisanpassung', en: 'Price adjustment' }),
  change: () => ({ de: 'Änderung der Fahrt', en: 'Changed journey' }),
};

async function applyProposal(tx: DbOrTx, booking: Booking, row: Adjustment, actor: Actor | null): Promise<AfterCommit> {
  const label = LABELS[row.kind](row.minutes);
  const result = await applyDelta(tx, booking, row.deltaCents, { code: row.kind, label, amountCents: row.deltaCents });
  await tx
    .update(priceAdjustments)
    .set({ status: 'applied', oldGrossCents: booking.grossCents, newGrossCents: result.booking.grossCents, decidedByUserId: actor?.userId ?? null, decidedAt: new Date() })
    .where(eq(priceAdjustments.id, row.id));
  await audit({ actorUserId: actor?.userId ?? null, action: 'booking.price_changed', entity: 'booking', entityId: booking.id, data: { changes: { grossCents: [booking.grossCents, result.booking.grossCents] }, reason: row.reason }, ip: actor?.ip }, tx);
  await notifyPriceChange(result.booking, label[booking.locale === 'de' ? 'de' : 'en'], row.deltaCents, tx);
  return result.after;
}

/** Minutes the driver had to wait: from arrival or the agreed time, whichever is later. */
export function waitingMinutesBetween(arrivedAt: Date | null, pickupAt: Date, onBoardAt: Date) {
  if (!arrivedAt) return 0;
  const from = Math.max(arrivedAt.getTime(), pickupAt.getTime());
  return Math.max(0, Math.round((onBoardAt.getTime() - from) / 60_000));
}

/**
 * After a ride: propose (or bill) waiting time beyond the free and pre-booked
 * minutes. Hourly bookings are already billed by time.
 */
export async function chargeWaitingTime(rideId: string, tx: DbOrTx): Promise<AfterCommit> {
  const nothing: AfterCommit = async () => {};
  const [ride] = await tx.select().from(rides).where(eq(rides.id, rideId));
  if (!ride || ride.waitingMinutes <= 0) return nothing;
  const booking = await lockBooking(tx, ride.bookingId);
  if (booking.tripType === 'hourly' || booking.grossCents == null || booking.status === 'cancelled') return nothing;

  const settings = await getPricingSettings();
  const areas = await tx.select().from(airports).where(eq(airports.active, true));
  const atAirport = areas.some((a) => withinRadius(ride.pickup, a, a.radiusKm));
  const free = atAirport ? settings.freeWaitingMinutesAirport : settings.freeWaitingMinutes;
  const billable = ride.waitingMinutes - free - (ride.leg === 1 ? booking.extraWaitingMinutes : 0);
  if (billable <= 0) return nothing;
  const [vehicle] = await tx.select().from(vehicleClasses).where(eq(vehicleClasses.id, booking.vehicleClassId));
  if (vehicle?.waitingPerMinuteCents == null) return nothing;

  const [row] = await tx
    .insert(priceAdjustments)
    .values({
      bookingId: booking.id,
      rideId,
      kind: 'waiting',
      deltaCents: billable * vehicle.waitingPerMinuteCents,
      minutes: billable,
      reason: `Wartezeit ${ride.waitingMinutes} Min., davon ${free} Min. frei${ride.leg === 1 && booking.extraWaitingMinutes ? `, ${booking.extraWaitingMinutes} Min. vorab gebucht` : ''}`,
    })
    .onConflictDoNothing()
    .returning();
  if (!row || settings.waitingBilling !== 'automatic') return nothing;
  return applyProposal(tx, booking, row, null);
}

export async function adjustmentsFor(bookingId: string) {
  return getDb().select().from(priceAdjustments).where(eq(priceAdjustments.bookingId, bookingId)).orderBy(asc(priceAdjustments.createdAt));
}

export async function pendingAdjustments(limit = 20) {
  return getDb()
    .select({ adjustment: priceAdjustments, reference: bookings.reference })
    .from(priceAdjustments)
    .innerJoin(bookings, eq(bookings.id, priceAdjustments.bookingId))
    .where(eq(priceAdjustments.status, 'pending'))
    .orderBy(desc(priceAdjustments.createdAt))
    .limit(limit);
}

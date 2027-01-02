import { randomInt } from 'node:crypto';
import { and, eq, gt, gte, inArray, lt, ne, notInArray, or, sql } from 'drizzle-orm';
import type { BookingData } from '@/shared/booking-schema';
import { amountDue } from '@/shared/amounts';
import { formatMoney, splitGross } from '@/shared/money';
import { audit } from '../audit';
import { companyCan, isStaff } from '../auth/permissions';
import { getPricingSettings, getProviderSettings, getVehicleClasses, isPlaceholder } from '../content/queries';
import { getDb, type DbOrTx } from '../db';
import { bookings, companies, companyMembers, costCenters, discountCodes, invoices, passengers, rides, users } from '../db/schema';
import { env, stripeConfigured } from '../env';
import { ApiError, badRequest, conflict, forbidden, notFound } from '../http/errors';
import { creditNote, invoiceBooking, originalInvoice } from '../invoicing/service';
import { enqueueNotification } from '../notifications/outbox';
import { expireOpenCheckouts, refundBooking } from '../payments/stripe';
import { randomToken, safeEqual, sha256 } from '../security/crypto';
import { confirmBooking } from './confirm';
import type { Actor } from './context';
import { bookingMailData } from './mail';
import { calculatePrices, loadValidQuote } from './quote';

export type Booking = typeof bookings.$inferSelect;

const ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ'; // without 0/O and 1/I
export const newReference = () => 'GS-' + Array.from({ length: 6 }, () => ALPHABET[randomInt(ALPHABET.length)]).join('');

/** Open receivables of a company: unpaid invoices plus confirmed rides not yet invoiced. */
export async function companyExposureCents(companyId: string, db: DbOrTx = getDb()) {
  const [open] = await db
    .select({ sum: sql<number>`coalesce(sum(${invoices.grossCents}), 0)::int` })
    .from(invoices)
    .where(and(eq(invoices.companyId, companyId), eq(invoices.status, 'issued')));
  const [pending] = await db
    .select({ sum: sql<number>`coalesce(sum(${bookings.grossCents} - ${bookings.voucherCents}), 0)::int` })
    .from(bookings)
    .where(
      and(
        eq(bookings.companyId, companyId),
        eq(bookings.paymentMethod, 'invoice'),
        inArray(bookings.status, ['confirmed', 'completed', 'pending_approval']),
        sql`not exists (select 1 from invoices i where i.booking_ids @> jsonb_build_array(${bookings.id}::text))`,
      ),
    );
  return (open?.sum ?? 0) + (pending?.sum ?? 0);
}

async function notifyApprovers(companyId: string, booking: Booking, requester: string, tx: DbOrTx) {
  const approvers = await tx
    .select({ email: users.email, locale: users.locale, name: users.firstName })
    .from(companyMembers)
    .innerJoin(users, eq(users.id, companyMembers.userId))
    .where(and(eq(companyMembers.companyId, companyId), eq(companyMembers.active, true), inArray(companyMembers.role, ['owner', 'approver'])));
  for (const a of approvers) {
    await enqueueNotification({ template: 'approval_required', to: a.email, locale: a.locale, data: { ...bookingMailData(booking), name: a.name, requester, url: `${env().APP_URL}/business/approvals` } }, tx);
  }
}

async function notifyDispatch(title: string, body: string, bookingId: string, tx: DbOrTx) {
  const provider = await getProviderSettings();
  if (isPlaceholder(provider.email)) return;
  await enqueueNotification({ template: 'staff_alert', to: provider.email, locale: 'de', data: { title, body, url: `${env().APP_URL}/ops/bookings/${bookingId}` } }, tx);
}

export type CreatedBooking = { booking: Booking; accessToken: string; needsPayment: boolean };

export async function createBooking(data: BookingData, actor: Actor, source: Booking['source'] = 'web'): Promise<CreatedBooking> {
  const db = getDb();

  // A resubmitted form (double click, retry) returns the first booking.
  const [existing] = await db.select().from(bookings).where(eq(bookings.idempotencyKey, data.idempotencyKey));
  if (existing) {
    const sameOwner = existing.userId === actor.userId || (existing.source === 'ops' && actor.role !== 'guest' && isStaff(actor.role));
    if (!sameOwner || existing.contactEmail !== data.contactEmail.toLowerCase()) throw conflict('conflict');
    const accessToken = randomToken();
    await db.update(bookings).set({ accessTokenHash: sha256(accessToken) }).where(eq(bookings.id, existing.id));
    return { booking: existing, accessToken, needsPayment: existing.status === 'pending_payment' && existing.paymentMethod === 'online' };
  }

  const quote = await loadValidQuote(data.quoteId, actor);
  if (!data.allowDuplicate) await assertNotBookedAlready(data.contactEmail, quote.request, actor);
  const vehicle = (await getVehicleClasses()).find((c) => c.code === data.vehicleClass);
  const quoted = quote.prices.find((p) => p.code === data.vehicleClass);
  if (!vehicle || !quoted) throw badRequest('invalid_request');
  if (quote.request.passengers > vehicle.maxPassengers || quote.request.luggage > vehicle.maxLuggage) throw badRequest('capacity_exceeded');

  // Recalculate with the current configuration; a changed price needs a new quote.
  const { prices, discountId, voucher } = await calculatePrices({ request: quote.request, route: quote.route ?? null, returnRoute: quote.returnRoute ?? null, serviceAreaOk: quote.serviceAreaOk, companyId: quote.companyId });
  const price = prices.find((p) => p.code === data.vehicleClass)!;
  if (price.grossCents !== quoted.grossCents) throw conflict('price_changed');
  const voucherCents = voucher && price.grossCents != null ? Math.min(voucher.balanceCents, price.grossCents) : 0;
  const covered = price.grossCents != null && voucherCents >= price.grossCents;

  const company = actor.company && data.customerType === 'business' ? actor.company : null;
  if (company && company.status !== 'active') throw forbidden('company_inactive');
  if (quote.companyId && !company) throw badRequest('quote_expired');
  if (company && !companyCan(company.role, 'book')) throw forbidden();

  const onRequest = price.grossCents == null;
  let paymentMethod: Booking['paymentMethod'] = 'undecided';
  if (data.paymentMethod === 'invoice') {
    if (!company) throw forbidden('invoice_not_allowed');
    paymentMethod = 'invoice';
  } else if (covered) {
    paymentMethod = 'voucher';
  } else if (stripeConfigured()) {
    paymentMethod = 'online';
  }

  const accessToken = randomToken();
  const request = quote.request;
  // Bookings keyed in by dispatch belong to the customer, not to the staff account.
  const ownerId = actor.role !== 'guest' && isStaff(actor.role) ? null : actor.userId;

  const booking = await db.transaction(async (tx) => {
    let companyRow: typeof companies.$inferSelect | undefined;
    let needsApproval = false;
    let costCenterId: string | null = null;
    let passengerId: string | null = null;

    if (company) {
      // Lock the company so parallel bookings cannot jointly exceed the credit limit.
      [companyRow] = await tx.select().from(companies).where(eq(companies.id, company.id)).for('update');
      if (paymentMethod === 'invoice') {
        if (!companyRow!.invoiceEnabled) throw forbidden('invoice_not_allowed');
        if (price.grossCents != null && (await companyExposureCents(company.id, tx)) + price.grossCents - voucherCents > companyRow!.creditLimitCents) {
          throw conflict('credit_limit_exceeded');
        }
      }
      const requested = data.costCenterId ?? company.costCenterId;
      if (requested) {
        const [center] = await tx.select().from(costCenters).where(and(eq(costCenters.id, requested), eq(costCenters.companyId, company.id), eq(costCenters.active, true)));
        if (!center) throw badRequest('invalid_request');
        costCenterId = center.id;
      }
      if (data.passengerDirectoryId) {
        const [p] = await tx.select().from(passengers).where(and(eq(passengers.id, data.passengerDirectoryId), eq(passengers.companyId, company.id)));
        if (!p) throw badRequest('invalid_request');
        passengerId = p.id;
      }
      const overThreshold = companyRow!.approvalThresholdCents != null && (price.grossCents ?? 0) > companyRow!.approvalThresholdCents;
      needsApproval = !companyCan(company.role, 'bookings.approve') && (company.requiresApproval || overThreshold || !companyCan(company.role, 'book.withoutApproval'));
    }

    if (discountId) {
      const claimed = await tx
        .update(discountCodes)
        .set({ usedCount: sql`${discountCodes.usedCount} + 1` })
        .where(and(eq(discountCodes.id, discountId), or(sql`${discountCodes.maxUses} is null`, lt(discountCodes.usedCount, discountCodes.maxUses))))
        .returning();
      if (!claimed.length) throw badRequest('invalid_discount');
    }
    if (voucherCents > 0) {
      // Take the credit atomically, so one voucher cannot be spent twice in parallel.
      const claimed = await tx
        .update(discountCodes)
        .set({ balanceCents: sql`${discountCodes.balanceCents} - ${voucherCents}`, usedCount: sql`${discountCodes.usedCount} + 1` })
        .where(and(eq(discountCodes.id, voucher!.id), gte(discountCodes.balanceCents, voucherCents)))
        .returning();
      if (!claimed.length) throw badRequest('invalid_discount');
    }

    const status: Booking['status'] = onRequest ? 'quote_requested' : needsApproval ? 'pending_approval' : 'pending_payment';
    const settings = await getPricingSettings();
    const [created] = await tx
      .insert(bookings)
      .values({
        reference: newReference(),
        status,
        tripType: request.tripType,
        userId: ownerId,
        companyId: company?.id ?? null,
        costCenterId,
        passengerDirectoryId: passengerId,
        quoteId: quote.id,
        vehicleClassId: vehicle.id,
        pickup: request.pickup,
        dropoff: request.dropoff,
        stops: request.stops,
        pickupAt: new Date(request.pickupAt),
        returnAt: request.returnAt ? new Date(request.returnAt) : null,
        durationHours: request.durationHours,
        distanceM: quote.route ? quote.route.distanceM + (quote.returnRoute?.distanceM ?? 0) : null,
        durationS: quote.route?.durationS ?? null,
        route: quote.route,
        passengerCount: request.passengers,
        luggageCount: request.luggage,
        extras: request.extras,
        extraWaitingMinutes: request.extraWaitingMinutes,
        flightNumber: data.flightNumber?.toUpperCase().replace(/\s/g, '') || null,
        wishes: data.wishes,
        customerType: data.customerType,
        contactName: data.contactName,
        contactEmail: data.contactEmail.toLowerCase(),
        contactPhone: data.contactPhone,
        passengerName: data.passengerName,
        passengerPhone: data.passengerPhone,
        billingAddress: data.billingAddress,
        lines: price.lines,
        netCents: price.netCents,
        vatCents: price.vatCents,
        grossCents: price.grossCents,
        vatRatePercent: settings.vatRatePercent,
        discountCodeId: discountId,
        voucherId: voucherCents > 0 ? voucher!.id : null,
        voucherCents,
        paymentMethod,
        paymentStatus: paymentMethod === 'invoice' ? 'not_required' : covered ? 'paid' : 'open',
        locale: data.locale,
        source,
        accessTokenHash: sha256(accessToken),
        idempotencyKey: data.idempotencyKey,
      })
      .returning();
    let result = created!;

    const mail = bookingMailData(result, accessToken);
    await enqueueNotification(
      { template: 'booking_received', to: result.contactEmail, locale: result.locale, data: { ...mail, quote: onRequest, awaitingPayment: status === 'pending_payment' && paymentMethod === 'online' } },
      tx,
    );
    if (status === 'quote_requested') await notifyDispatch(`Angebotsanfrage ${result.reference}`, `${result.contactName}, ${mail.when}\n${mail.from} → ${mail.to}`, result.id, tx);
    if (status === 'pending_approval') await notifyApprovers(company!.id, result, data.contactName, tx);
    if (status === 'pending_payment' && paymentMethod === 'invoice') result = await confirmBooking(result.id, tx);
    // Fully covered by a voucher: nothing left to pay, so it is confirmed and invoiced now.
    if (status === 'pending_payment' && paymentMethod === 'voucher') {
      result = await confirmBooking(result.id, tx);
      await invoiceBooking(result, { paid: true }, tx);
    }
    // Without a payment provider dispatch has to arrange payment personally.
    if (status === 'pending_payment' && paymentMethod === 'undecided') await notifyDispatch(`Zahlung klären: ${result.reference}`, 'Online-Zahlung ist nicht eingerichtet. Bitte Zahlungsweg mit der Kundschaft klären.', result.id, tx);
    await audit({ actorUserId: actor.userId, action: 'booking.created', entity: 'booking', entityId: result.id, data: { status, source, gross: result.grossCents }, ip: actor.ip }, tx);
    return result;
  });

  return { booking, accessToken, needsPayment: booking.status === 'pending_payment' && booking.paymentMethod === 'online' };
}

/**
 * The same ride booked twice by the same person within a day is almost always a
 * mistake (reload, second tab). The caller may confirm it is intended.
 */
async function assertNotBookedAlready(email: string, request: { pickup: { address: string }; pickupAt: string }, actor: Actor) {
  const [duplicate] = await getDb()
    .select({ reference: bookings.reference, userId: bookings.userId })
    .from(bookings)
    .where(
      and(
        eq(bookings.contactEmail, email.toLowerCase()),
        eq(bookings.pickupAt, new Date(request.pickupAt)),
        sql`${bookings.pickup}->>'address' = ${request.pickup.address}`,
        notInArray(bookings.status, ['cancelled', 'rejected']),
        gt(bookings.createdAt, new Date(Date.now() - 24 * 3600_000)),
      ),
    )
    .limit(1);
  if (!duplicate) return;
  const own = actor.role !== 'guest' && (isStaff(actor.role) || duplicate.userId === actor.userId);
  throw conflict('possible_duplicate', own ? { reference: duplicate.reference } : undefined);
}

/* ───────────── Access control ───────────── */

export function canViewBooking(booking: Booking, actor: Actor, token?: string | null): boolean {
  if (token && safeEqual(sha256(token), booking.accessTokenHash)) return true;
  if (actor.role !== 'guest' && isStaff(actor.role)) return true;
  if (booking.companyId) {
    if (actor.company?.id !== booking.companyId) return false;
    return companyCan(actor.company.role, 'bookings.viewAll') || booking.userId === actor.userId;
  }
  return Boolean(actor.userId && booking.userId === actor.userId);
}

export async function getBookingByReference(reference: string, actor: Actor, token?: string | null) {
  const [booking] = await getDb().select().from(bookings).where(eq(bookings.reference, reference.toUpperCase()));
  // Same answer for "missing" and "not yours", so references cannot be probed.
  if (!booking || !canViewBooking(booking, actor, token)) throw notFound();
  return booking;
}

export async function getBookingById(id: string) {
  const [booking] = await getDb().select().from(bookings).where(eq(bookings.id, id));
  if (!booking) throw notFound();
  return booking;
}

/* ───────────── Approval and offers ───────────── */

export async function decideApproval(bookingId: string, approve: boolean, actor: Actor) {
  const booking = await getBookingById(bookingId);
  if (!actor.company || booking.companyId !== actor.company.id || !companyCan(actor.company.role, 'bookings.approve')) throw notFound();
  if (booking.status !== 'pending_approval') throw conflict('invalid_transition');
  return getDb().transaction(async (tx) => {
    const status = approve ? ('pending_payment' as const) : ('rejected' as const);
    const [updated] = await tx
      .update(bookings)
      .set({ status, approvedByUserId: actor.userId, approvedAt: new Date() })
      .where(and(eq(bookings.id, bookingId), eq(bookings.status, 'pending_approval')))
      .returning();
    if (!updated) throw conflict('invalid_transition');
    await audit({ actorUserId: actor.userId, action: approve ? 'booking.approved' : 'booking.rejected', entity: 'booking', entityId: bookingId, ip: actor.ip }, tx);
    if (approve && updated.paymentMethod === 'invoice') return confirmBooking(updated.id, tx);
    if (approve && updated.paymentMethod === 'voucher') {
      const confirmed = await confirmBooking(updated.id, tx);
      await invoiceBooking(confirmed, { paid: true }, tx);
      return confirmed;
    }
    if (!approve) await enqueueNotification({ template: 'booking_cancelled', to: updated.contactEmail, locale: updated.locale, data: bookingMailData(updated) }, tx);
    return updated;
  });
}

/** Staff sets the price of a quote request and sends the offer. */
export async function sendOffer(bookingId: string, grossCents: number, actor: Actor) {
  const booking = await getBookingById(bookingId);
  if (booking.status !== 'quote_requested' && !(booking.status === 'pending_payment' && booking.paymentStatus !== 'paid')) throw conflict('invalid_transition');
  if (booking.status === 'pending_payment') await expireOpenCheckouts(booking.id);
  const settings = await getPricingSettings();
  const { netCents, vatCents } = splitGross(grossCents, settings.vatRatePercent);
  const accessToken = randomToken();
  return getDb().transaction(async (tx) => {
    const byInvoice = booking.paymentMethod === 'invoice';
    const [updated] = await tx
      .update(bookings)
      .set({
        status: 'pending_payment',
        grossCents,
        netCents,
        vatCents,
        vatRatePercent: settings.vatRatePercent,
        lines: [{ code: 'offer', label: { de: 'Individuelles Angebot', en: 'Tailored quote' }, amountCents: grossCents }],
        paymentMethod: byInvoice ? 'invoice' : stripeConfigured() ? 'online' : 'undecided',
        accessTokenHash: sha256(accessToken),
      })
      .where(eq(bookings.id, bookingId))
      .returning();
    await enqueueNotification({ template: 'quote_offer', to: updated!.contactEmail, locale: updated!.locale, data: bookingMailData(updated!, accessToken) }, tx);
    await audit({ actorUserId: actor.userId, action: 'booking.offer_sent', entity: 'booking', entityId: bookingId, data: { grossCents }, ip: actor.ip }, tx);
    return byInvoice ? confirmBooking(bookingId, tx) : updated!;
  });
}

/** Staff records a payment received outside Stripe (bank transfer, terminal). */
export async function recordManualPayment(bookingId: string, note: string, actor: Actor) {
  const booking = await getBookingById(bookingId);
  if (booking.status !== 'pending_payment' || booking.grossCents == null) throw conflict('invalid_transition');
  const { payments } = await import('../db/schema');
  return getDb().transaction(async (tx) => {
    await tx.insert(payments).values({ bookingId, provider: 'manual', status: 'paid', amountCents: amountDue(booking), note, createdByUserId: actor.userId });
    await tx.update(bookings).set({ paymentStatus: 'paid', paymentMethod: 'manual' }).where(eq(bookings.id, bookingId));
    const confirmed = await confirmBooking(bookingId, tx);
    await invoiceBooking(confirmed, { paid: true }, tx);
    await audit({ actorUserId: actor.userId, action: 'payment.manual', entity: 'booking', entityId: bookingId, data: { amount: amountDue(booking), note }, ip: actor.ip }, tx);
    return confirmed;
  });
}

/* ───────────── Cancellation ───────────── */

export async function cancellationTerms(booking: Booking, now = new Date()) {
  const settings = await getPricingSettings();
  const hoursLeft = (booking.pickupAt.getTime() - now.getTime()) / 3_600_000;
  const free = booking.status !== 'confirmed' || hoursLeft >= settings.freeCancellationHours;
  const feeCents = free ? 0 : Math.round(((booking.grossCents ?? 0) * settings.lateCancellationFeePercent) / 100);
  return { free, feeCents, freeCancellationHours: settings.freeCancellationHours, lateFeePercent: settings.lateCancellationFeePercent };
}

async function executeCancellation(booking: Booking, feeCents: number, actorUserId: string | null, ip?: string | null) {
  // Nobody may pay for a cancelled ride through a checkout that is still open.
  if (booking.status === 'pending_payment') await expireOpenCheckouts(booking.id).catch(() => {});
  // The fee is taken from money paid first and only then from voucher credit.
  const paidMoney = booking.paymentStatus === 'paid' ? amountDue(booking) : 0;
  const voucherUsed = Math.min(booking.voucherCents, Math.max(0, feeCents - paidMoney));
  const refund = Math.max(0, paidMoney - feeCents);

  const updated = await getDb().transaction(async (tx) => {
    const [row] = await tx
      .update(bookings)
      .set({ status: 'cancelled', cancelledAt: new Date(), cancellationFeeCents: feeCents, voucherCents: voucherUsed })
      .where(and(eq(bookings.id, booking.id), ne(bookings.status, 'cancelled')))
      .returning();
    if (!row) throw conflict('not_cancellable');
    if (booking.voucherId && booking.voucherCents > voucherUsed) {
      await tx.update(discountCodes).set({ balanceCents: sql`${discountCodes.balanceCents} + ${booking.voucherCents - voucherUsed}` }).where(eq(discountCodes.id, booking.voucherId));
    }
    await tx.update(rides).set({ status: 'cancelled' }).where(and(eq(rides.bookingId, booking.id), ne(rides.status, 'completed')));
    // Reverse an existing invoice, keeping only the cancellation fee.
    const invoice = await originalInvoice(booking.id, tx);
    if (invoice?.type === 'invoice' && invoice.grossCents > feeCents) await creditNote(invoice, invoice.grossCents - feeCents, tx);
    await enqueueNotification(
      {
        template: 'booking_cancelled',
        to: row.contactEmail,
        locale: row.locale,
        data: { ...bookingMailData(row), fee: feeCents ? formatMoney(feeCents, row.locale) : '', refund: refund > 0 ? formatMoney(refund, row.locale) : '' },
      },
      tx,
    );
    await audit({ actorUserId, action: 'booking.cancelled', entity: 'booking', entityId: booking.id, data: { feeCents, refund }, ip }, tx);
    return row;
  });

  if (refund > 0) {
    try {
      const done = await refundBooking(booking.id, refund);
      if (!done) await getDb().transaction((tx) => notifyDispatch(`Erstattung manuell: ${booking.reference}`, `Bitte ${formatMoney(refund, 'de')} manuell erstatten.`, booking.id, tx));
    } catch (error) {
      const { reportError } = await import('../monitoring');
      reportError(error, { where: 'refund', bookingId: booking.id });
      await getDb().transaction((tx) => notifyDispatch(`Erstattung fehlgeschlagen: ${booking.reference}`, 'Die automatische Erstattung ist fehlgeschlagen. Bitte in Stripe prüfen.', booking.id, tx));
    }
  }
  return updated;
}

async function assertNotStarted(booking: Booking) {
  if (['cancelled', 'completed', 'rejected'].includes(booking.status)) throw conflict('not_cancellable');
  const started = await getDb()
    .select({ id: rides.id })
    .from(rides)
    .where(and(eq(rides.bookingId, booking.id), inArray(rides.status, ['en_route', 'arrived', 'passenger_on_board', 'in_progress', 'destination_reached', 'completed'])));
  if (started.length) throw conflict('not_cancellable');
}

/** Customer cancellation: free cases take effect at once, late ones become a request. */
export async function requestCancellation(booking: Booking, reason: string, actor: Actor) {
  await assertNotStarted(booking);
  const terms = await cancellationTerms(booking);
  if (terms.free) {
    await getDb().update(bookings).set({ cancellationRequestedAt: new Date(), cancellationReason: reason }).where(eq(bookings.id, booking.id));
    await executeCancellation(booking, 0, actor.userId, actor.ip);
    return { outcome: 'cancelled' as const, feeCents: 0 };
  }
  if (booking.cancellationRequestedAt) throw new ApiError(409, 'conflict');
  await getDb().transaction(async (tx) => {
    await tx.update(bookings).set({ cancellationRequestedAt: new Date(), cancellationReason: reason }).where(eq(bookings.id, booking.id));
    await notifyDispatch(`Stornierungsanfrage ${booking.reference}`, `Grund: ${reason || '—'}\nGebühr laut Bedingungen: ${formatMoney(terms.feeCents, 'de')}`, booking.id, tx);
    await audit({ actorUserId: actor.userId, action: 'booking.cancellation_requested', entity: 'booking', entityId: booking.id, data: { reason }, ip: actor.ip }, tx);
  });
  return { outcome: 'requested' as const, feeCents: terms.feeCents };
}

/** Staff cancels with an explicit fee (including approving a request). */
export async function cancelByStaff(bookingId: string, feeCents: number, actor: Actor) {
  const booking = await getBookingById(bookingId);
  if (['cancelled', 'rejected'].includes(booking.status)) throw conflict('not_cancellable');
  if (feeCents > (booking.grossCents ?? 0)) throw badRequest('invalid_request');
  return executeCancellation(booking, feeCents, actor.userId, actor.ip);
}

/** Called when the last ride of a booking is finished. */
export async function completeBookingIfDone(bookingId: string, tx: DbOrTx) {
  const open = await tx.select({ id: rides.id }).from(rides).where(and(eq(rides.bookingId, bookingId), sql`${rides.status} not in ('completed','cancelled')`));
  if (open.length) return;
  const [booking] = await tx.update(bookings).set({ status: 'completed' }).where(and(eq(bookings.id, bookingId), eq(bookings.status, 'confirmed'))).returning();
  if (!booking) return;
  if (booking.paymentMethod === 'invoice' && booking.companyId) {
    const [company] = await tx.select().from(companies).where(eq(companies.id, booking.companyId));
    if (company && !company.monthlyStatement) await invoiceBooking(booking, { paid: false }, tx);
  }
  await enqueueNotification({ template: 'ride_completed', to: booking.contactEmail, locale: booking.locale, data: bookingMailData(booking) }, tx);
}

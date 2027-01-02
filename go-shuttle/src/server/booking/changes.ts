/**
 * Changing a booked ride. Unpaid bookings are updated at once; confirmed ones
 * become a request that dispatch approves with a server-calculated price.
 */
import { and, asc, desc, eq, inArray, notInArray, sql } from 'drizzle-orm';
import type { ChangeInput } from '@/shared/booking-schema';
import { formatMoney, splitGross } from '@/shared/money';
import { audit } from '../audit';
import { companyCan } from '../auth/permissions';
import { getDb, type DbOrTx } from '../db';
import {
  bookings,
  changeRequests,
  companies,
  companyMembers,
  discountCodes,
  priceAdjustments,
  rideEvents,
  rides,
  users,
  vehicleClasses,
  type BookingChange,
  type ClassPrice,
  type StoredRoute,
} from '../db/schema';
import { findingsFor } from '../dispatch/service';
import { env } from '../env';
import { badRequest, conflict, notFound } from '../http/errors';
import { mapsProvider } from '../maps';
import { reportError } from '../monitoring';
import { enqueueNotification } from '../notifications/outbox';
import { expireOpenCheckouts } from '../payments/stripe';
import { publish } from '../realtime';
import { alertStaff, applyDelta, type AfterCommit } from './adjustments';
import { expectedEnd } from './confirm';
import type { Actor } from './context';
import { bookingMailData } from './mail';
import { calculatePrices, resolvePoint, serviceAreaFor, validateTimes } from './quote';

type Booking = typeof bookings.$inferSelect;
export type ChangeRequest = typeof changeRequests.$inferSelect;

const CHANGEABLE: Booking['status'][] = ['quote_requested', 'pending_approval', 'pending_payment', 'confirmed'];
const STARTED = ['en_route', 'arrived', 'passenger_on_board', 'in_progress', 'destination_reached', 'completed'] as const;

export async function openChangeRequest(bookingId: string, db: DbOrTx = getDb()) {
  const [row] = await db.select().from(changeRequests).where(and(eq(changeRequests.bookingId, bookingId), eq(changeRequests.status, 'open'))).orderBy(desc(changeRequests.createdAt));
  return row ?? null;
}

export async function canChange(booking: Booking, db: DbOrTx = getDb()) {
  if (!CHANGEABLE.includes(booking.status) || booking.cancellationRequestedAt) return false;
  const [started] = await db.select({ id: rides.id }).from(rides).where(and(eq(rides.bookingId, booking.id), inArray(rides.status, [...STARTED]))).limit(1);
  return !started;
}

/** Prices the wished ride with the booking's class, extras, company terms and discount. */
export async function priceChange(booking: Booking, input: ChangeInput) {
  const hourly = booking.tripType === 'hourly';
  const times = validateTimes({ ...input, tripType: booking.tripType });
  const pickup = await resolvePoint(input.pickup);
  const dropoff = hourly || !input.dropoff ? null : await resolvePoint(input.dropoff);
  const stops = hourly ? [] : await Promise.all(input.stops.map(resolvePoint));

  let route: StoredRoute | null = null;
  let returnRoute: StoredRoute | null = null;
  const provider = mapsProvider();
  if (provider && dropoff) {
    try {
      route = await provider.route([pickup, ...stops, dropoff], times.pickupAt);
      if (times.returnAt) returnRoute = await provider.route([dropoff, ...[...stops].reverse(), pickup], times.returnAt);
    } catch (error) {
      reportError(error, { where: 'maps.route' });
    }
  }

  const data: BookingChange = {
    pickup,
    dropoff,
    stops,
    pickupAt: times.pickupAt.toISOString(),
    returnAt: times.returnAt?.toISOString() ?? null,
    durationHours: hourly ? input.durationHours : null,
    passengers: input.passengers,
    luggage: input.luggage,
    flightNumber: input.flightNumber?.toUpperCase().replace(/\s/g, '') || null,
    wishes: input.wishes,
  };
  const [vehicle] = await getDb().select().from(vehicleClasses).where(eq(vehicleClasses.id, booking.vehicleClassId));
  if (data.passengers > vehicle!.maxPassengers || data.luggage > vehicle!.maxLuggage) throw badRequest('capacity_exceeded');

  const { prices } = await calculatePrices({
    request: { ...data, tripType: booking.tripType, extras: booking.extras, extraWaitingMinutes: booking.extraWaitingMinutes, discountCode: null },
    route,
    returnRoute,
    serviceAreaOk: await serviceAreaFor(pickup, dropoff),
    companyId: booking.companyId,
    keepDiscountId: booking.discountCodeId,
  });
  const price = prices.find((p) => p.code === vehicle!.code);
  // A class that was switched off meanwhile is priced by staff.
  const manual = await getDb().select({ sum: sql<number>`coalesce(sum(${priceAdjustments.deltaCents}), 0)::int` }).from(priceAdjustments).where(and(eq(priceAdjustments.bookingId, booking.id), eq(priceAdjustments.kind, 'manual'), eq(priceAdjustments.status, 'applied')));
  // An individual quote stays as agreed until staff sets a new one.
  const individual = booking.lines.some((l) => l.code === 'offer');
  const grossCents = individual || price?.grossCents == null ? null : Math.max(0, price.grossCents + (manual[0]?.sum ?? 0));
  const deltaCents = grossCents != null && booking.grossCents != null ? grossCents - booking.grossCents : null;
  const direct = booking.status === 'quote_requested' || (booking.status !== 'confirmed' && booking.paymentStatus !== 'paid' && grossCents != null);
  return { data, route, returnRoute, price: price ?? null, grossCents, deltaCents, direct };
}

type Priced = Awaited<ReturnType<typeof priceChange>>;

/** Writes the new journey to the booking and its rides; blocked assignments are released. */
async function applyJourney(tx: DbOrTx, booking: Booking, data: BookingChange, route: StoredRoute | null, returnRoute: StoredRoute | null) {
  const [updated] = await tx
    .update(bookings)
    .set({
      pickup: data.pickup,
      dropoff: data.dropoff,
      stops: data.stops,
      pickupAt: new Date(data.pickupAt),
      returnAt: data.returnAt ? new Date(data.returnAt) : null,
      durationHours: data.durationHours,
      passengerCount: data.passengers,
      luggageCount: data.luggage,
      flightNumber: data.flightNumber,
      wishes: data.wishes,
      route,
      distanceM: route ? route.distanceM + (returnRoute?.distanceM ?? 0) : booking.distanceM,
      durationS: route?.durationS ?? booking.durationS,
    })
    .where(eq(bookings.id, booking.id))
    .returning();

  const released: string[] = [];
  const drivers = new Set<string>();
  const list = await tx.select().from(rides).where(and(eq(rides.bookingId, booking.id), notInArray(rides.status, ['completed', 'cancelled']))).orderBy(asc(rides.leg), asc(rides.unit));
  for (const ride of list) {
    const back = ride.leg === 2;
    const pickupAt = back ? updated!.returnAt! : updated!.pickupAt;
    await tx
      .update(rides)
      .set({
        pickup: back ? updated!.dropoff! : updated!.pickup,
        dropoff: back ? updated!.pickup : updated!.dropoff,
        stops: back ? [...updated!.stops].reverse() : updated!.stops,
        pickupAt,
        expectedEndAt: expectedEnd(updated!, pickupAt, back ? returnRoute : route),
        etaAt: null,
        delayMinutes: 0,
        delayNotifiedAt: null,
      })
      .where(eq(rides.id, ride.id));
    await tx.insert(rideEvents).values({ rideId: ride.id, type: 'changed' });
    if (!ride.driverId && !ride.vehicleId) continue;
    if (ride.driverId) drivers.add(ride.driverId);
    const findings = await findingsFor(ride.id, ride.driverId, ride.vehicleId, tx);
    if (findings.some((f) => f.severity === 'block')) {
      await tx.update(rides).set({ driverId: null, vehicleId: null, status: 'unassigned', acceptedAt: null }).where(eq(rides.id, ride.id));
      released.push(findings.filter((f) => f.severity === 'block').map((f) => f.code).join(', '));
    }
  }
  if (released.length) await alertStaff(`Zuweisung aufgehoben: ${booking.reference}`, `Nach der Änderung passen Fahrer oder Fahrzeug nicht mehr (${released.join('; ')}). Bitte neu zuweisen.`, booking.id, tx);
  const after: AfterCommit = async () => {
    await publish({ topic: 'ops', type: 'ride', bookingId: booking.id });
    for (const driverId of drivers) await publish({ topic: `driver:${driverId}`, type: 'ride', bookingId: booking.id });
  };
  return { booking: updated!, after };
}

/** Replaces the price of a booking that is not paid yet. */
async function reprice(tx: DbOrTx, booking: Booking, priced: Priced, actor: Actor): Promise<AfterCommit> {
  if (priced.grossCents == null || priced.grossCents === booking.grossCents) return async () => {};
  const rate = booking.vatRatePercent ?? priced.price!.vatRatePercent;
  const { netCents, vatCents } = splitGross(priced.grossCents, rate);
  const manual = priced.grossCents - priced.price!.grossCents!;
  const lines = manual ? [...priced.price!.lines, { code: 'adjustment', label: { de: 'Preisanpassung', en: 'Price adjustment' }, amountCents: manual }] : priced.price!.lines;
  let voucherCents = booking.voucherCents;
  if (voucherCents > priced.grossCents && booking.voucherId) {
    await tx.update(discountCodes).set({ balanceCents: sql`${discountCodes.balanceCents} + ${voucherCents - priced.grossCents}` }).where(eq(discountCodes.id, booking.voucherId));
    voucherCents = priced.grossCents;
  }
  await tx.update(bookings).set({ grossCents: priced.grossCents, netCents, vatCents, lines, voucherCents }).where(eq(bookings.id, booking.id));
  await audit({ actorUserId: actor.userId, action: 'booking.price_changed', entity: 'booking', entityId: booking.id, data: { changes: { grossCents: [booking.grossCents, priced.grossCents] }, reason: 'Änderung der Fahrt' }, ip: actor.ip }, tx);

  // A company's approval rules apply to the new amount as well.
  if (booking.companyId && booking.status === 'pending_payment' && (booking.grossCents ?? 0) < priced.grossCents) {
    const [company] = await tx.select().from(companies).where(eq(companies.id, booking.companyId));
    const over = company?.approvalThresholdCents != null && priced.grossCents > company.approvalThresholdCents;
    if (over && !(actor.company && companyCan(actor.company.role, 'bookings.approve'))) {
      await tx.update(bookings).set({ status: 'pending_approval', approvedAt: null, approvedByUserId: null }).where(eq(bookings.id, booking.id));
      const approvers = await tx.select({ email: users.email, locale: users.locale, name: users.firstName }).from(companyMembers).innerJoin(users, eq(users.id, companyMembers.userId)).where(and(eq(companyMembers.companyId, booking.companyId), eq(companyMembers.active, true), inArray(companyMembers.role, ['owner', 'approver'])));
      for (const a of approvers) {
        await enqueueNotification({ template: 'approval_required', to: a.email, locale: a.locale, data: { ...bookingMailData(booking), name: a.name, requester: booking.contactName, url: `${env().APP_URL}/business/approvals` } }, tx);
      }
    }
  }
  return async () => {
    if (booking.status === 'pending_payment') await expireOpenCheckouts(booking.id).catch((error) => reportError(error, { where: 'checkout.expire', bookingId: booking.id }));
  };
}

export async function requestChange(booking: Booking, input: ChangeInput, actor: Actor) {
  if (!(await canChange(booking))) throw conflict('not_changeable');
  if (await openChangeRequest(booking.id)) throw conflict('change_open');
  const priced = await priceChange(booking, input);

  if (priced.direct) {
    const after = await getDb().transaction(async (tx) => {
      const [locked] = await tx.select().from(bookings).where(eq(bookings.id, booking.id)).for('update');
      if (!locked || locked.status !== booking.status || locked.paymentStatus !== booking.paymentStatus) throw conflict('conflict');
      const journey = await applyJourney(tx, locked, priced.data, priced.route, priced.returnRoute);
      const money = await reprice(tx, locked, priced, actor);
      const [current] = await tx.select().from(bookings).where(eq(bookings.id, booking.id));
      await enqueueNotification({ template: 'change_decided', to: current!.contactEmail, locale: current!.locale, data: { ...bookingMailData(current!), approved: true } }, tx);
      await audit({ actorUserId: actor.userId, action: 'booking.changed', entity: 'booking', entityId: booking.id, data: { by: actor.userId ? 'account' : 'link' }, ip: actor.ip }, tx);
      return async () => {
        await money();
        await journey.after();
      };
    });
    await after();
    return { outcome: 'applied' as const, grossCents: priced.grossCents, deltaCents: priced.deltaCents };
  }

  const price: ClassPrice = { ...(priced.price ?? ({} as ClassPrice)), grossCents: priced.grossCents };
  await getDb().transaction(async (tx) => {
    await tx.insert(changeRequests).values({ bookingId: booking.id, data: priced.data, route: priced.route, returnRoute: priced.returnRoute, price, message: input.message || null, createdByUserId: actor.userId });
    await alertStaff(`Änderungsanfrage ${booking.reference}`, `${input.message || 'Ohne Nachricht'}\nNeuer Preis: ${priced.grossCents != null ? formatMoney(priced.grossCents, 'de') : 'individuell'}`, booking.id, tx);
    await enqueueNotification({ template: 'change_received', to: booking.contactEmail, locale: booking.locale, data: bookingMailData(booking) }, tx);
    await audit({ actorUserId: actor.userId, action: 'booking.change_requested', entity: 'booking', entityId: booking.id, ip: actor.ip }, tx);
  });
  await publish({ topic: 'ops', type: 'booking', bookingId: booking.id });
  return { outcome: 'requested' as const, grossCents: priced.grossCents, deltaCents: priced.deltaCents };
}

/** Staff accepts (optionally with another price) or declines a change request. */
export async function decideChange(requestId: string, decision: { approve: boolean; response?: string | null; grossCents?: number | null }, actor: Actor, permissions: { finance: boolean }) {
  const after = await getDb().transaction(async (tx) => {
    const [request] = await tx.select().from(changeRequests).where(eq(changeRequests.id, requestId)).for('update');
    if (!request) throw notFound();
    if (request.status !== 'open') throw conflict('invalid_transition');
    const [booking] = await tx.select().from(bookings).where(eq(bookings.id, request.bookingId)).for('update');
    if (!booking) throw notFound();
    let effects: AfterCommit[] = [];
    if (decision.approve) {
      if (!(await canChange(booking, tx))) throw conflict('not_changeable');
      const gross = decision.grossCents ?? request.price.grossCents ?? booking.grossCents;
      const journey = await applyJourney(tx, booking, request.data, request.route, request.returnRoute);
      effects = [journey.after];
      const delta = gross != null && booking.grossCents != null ? gross - booking.grossCents : 0;
      if (delta !== 0) {
        if (!permissions.finance && ['paid', 'partially_refunded'].includes(booking.paymentStatus)) throw conflict('finance_required');
        const money = await applyDelta(tx, journey.booking, delta, { code: 'change', label: { de: 'Änderung der Fahrt', en: 'Changed journey' }, amountCents: delta });
        effects.push(money.after);
        await tx.insert(priceAdjustments).values({ bookingId: booking.id, kind: 'change', deltaCents: delta, oldGrossCents: booking.grossCents, newGrossCents: gross, reason: decision.response || 'Änderung der Fahrt', status: 'applied', createdByUserId: request.createdByUserId, decidedByUserId: actor.userId, decidedAt: new Date() });
      }
    }
    await tx.update(changeRequests).set({ status: decision.approve ? 'approved' : 'rejected', response: decision.response || null, decidedByUserId: actor.userId, decidedAt: new Date() }).where(eq(changeRequests.id, requestId));
    const [current] = await tx.select().from(bookings).where(eq(bookings.id, booking.id));
    await enqueueNotification({ template: 'change_decided', to: current!.contactEmail, locale: current!.locale, data: { ...bookingMailData(current!), approved: decision.approve, response: decision.response ?? '' } }, tx);
    await audit({ actorUserId: actor.userId, action: decision.approve ? 'booking.change_approved' : 'booking.change_rejected', entity: 'booking', entityId: booking.id, data: { request: requestId }, ip: actor.ip }, tx);
    return async () => {
      for (const effect of effects) await effect();
    };
  });
  await after();
}

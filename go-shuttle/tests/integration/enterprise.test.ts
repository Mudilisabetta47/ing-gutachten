import { and, eq } from 'drizzle-orm';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { adjustPrice, decideAdjustment } from '@/server/booking/adjustments';
import { decideChange, openChangeRequest, requestChange } from '@/server/booking/changes';
import { onBehalfOf } from '@/server/booking/context';
import { guest } from '@/server/booking/context';
import { createQuote } from '@/server/booking/quote';
import { cancelByStaff, createBooking } from '@/server/booking/service';
import { closeDb, getDb } from '@/server/db';
import { bookings, changeRequests, companies, discountCodes, drivers, invoices, payments, priceAdjustments, regionalRates, rides, vehicleClasses, vehicles } from '@/server/db/schema';
import { addVehicleSlot, assignRide, checkAssignment, removeVehicleSlot } from '@/server/dispatch/service';
import { createCheckout } from '@/server/payments/stripe';
import { advanceRide } from '@/server/rides/service';
import { changeSchema } from '@/shared/booking-schema';
import { actorFor, book, bookingInput, deliver, fakeStripe, places, quoteInput, resetDatabase, weekday } from './helpers';

const one = async <T>(q: Promise<T[]>) => (await q)[0]!;
const reload = (id: string) => one(getDb().select().from(bookings).where(eq(bookings.id, id)));
const ridesOf = (id: string) => getDb().select().from(rides).where(eq(rides.bookingId, id)).orderBy(rides.leg, rides.unit);
const voucher = () => one(getDb().select().from(discountCodes).where(eq(discountCodes.code, 'TEST-GUTSCHEIN-50')));
const priceOf = (quote: { prices: { code: string; grossCents: number | null; lines: { code: string }[] }[] }, code: string) => quote.prices.find((p) => p.code === code)!;

async function confirmByPayment(booking: { id: string; grossCents: number | null; voucherCents: number }) {
  fakeStripe();
  await createCheckout(await reload(booking.id), null);
  const [payment] = await getDb().select().from(payments).where(and(eq(payments.bookingId, booking.id), eq(payments.status, 'open')));
  const session = { id: payment!.providerSessionId, payment_status: 'paid', amount_total: (booking.grossCents ?? 0) - booking.voucherCents, currency: 'eur', payment_intent: 'pi_main', metadata: { bookingId: booking.id } };
  await deliver('checkout.session.completed', session);
  return reload(booking.id);
}

beforeEach(resetDatabase);
afterAll(closeDb);

describe('tariffs', () => {
  it('uses the day rate as soon as it is cheaper than the hours', async () => {
    const short = await createQuote(quoteInput({ tripType: 'hourly', dropoff: null, durationHours: 3 }), guest());
    const long = await createQuote(quoteInput({ tripType: 'hourly', dropoff: null, durationHours: 10 }), guest());
    expect(priceOf(short, 'business').lines[0]!.code).toBe('hourly');
    // 10 h × 55 € would be 550 €; the demo day rate is 460 € (+ 12 € base).
    expect(priceOf(long, 'business').lines[0]!.code).toBe('daily');
    expect(priceOf(long, 'business').grossCents).toBe(1200 + 46000);
  });

  it('applies a regional tariff only inside its circle and per class', async () => {
    const business = await one(getDb().select().from(vehicleClasses).where(eq(vehicleClasses.code, 'business')));
    await getDb().insert(regionalRates).values({ name: 'Bremen', lat: 53.08, lng: 8.8, radiusKm: 10, vehicleClassId: business.id, perKmCents: 460 });
    const inside = await createQuote(quoteInput({ dropoff: places.uebersee }), guest());
    const outside = await createQuote(quoteInput({ pickup: places.hamburgHbf, dropoff: places.bremenHbf }), guest());
    expect(priceOf(inside, 'business').lines[0]).toMatchObject({ code: 'distance' });
    expect(inside.prices.find((p) => p.code === 'business')!.lines[0]!.label.de).toContain('Tarif Bremen');
    expect(inside.prices.find((p) => p.code === 'first')!.lines[0]!.label.de).not.toContain('Tarif');
    expect(outside.prices.find((p) => p.code === 'business')!.lines[0]!.label.de).not.toContain('Tarif');
  });

  it('charges no night surcharge unless it is configured', async () => {
    const night = await createQuote(quoteInput({ pickupAt: weekday('02:00') }), guest());
    expect(priceOf(night, 'business').lines.map((l) => l.code)).not.toContain('night');
  });
});

describe('vouchers', () => {
  it('pays part of a ride and is spent atomically', async () => {
    const { booking } = await book(undefined, { discountCode: 'test-gutschein-50' });
    expect(booking.voucherCents).toBe(Math.min(5000, booking.grossCents!));
    expect((await voucher()).balanceCents).toBe(5000 - booking.voucherCents);
    const stripe = fakeStripe();
    if (booking.grossCents! > booking.voucherCents) {
      await createCheckout(booking, null);
      expect(stripe.sessions[0]!.line_items![0]!.price_data!.unit_amount).toBe(booking.grossCents! - booking.voucherCents);
    }
  });

  it('confirms a fully covered ride without payment and restores credit on cancellation', async () => {
    await getDb().update(discountCodes).set({ balanceCents: 100_000 }).where(eq(discountCodes.code, 'TEST-GUTSCHEIN-50'));
    const { booking, needsPayment } = await book(undefined, { discountCode: 'TEST-GUTSCHEIN-50' });
    expect(needsPayment).toBe(false);
    expect(booking).toMatchObject({ status: 'confirmed', paymentStatus: 'paid', paymentMethod: 'voucher' });
    const [invoice] = await getDb().select().from(invoices);
    expect(invoice).toMatchObject({ status: 'paid', grossCents: booking.grossCents, paidByVoucherCents: booking.grossCents });

    const admin = await actorFor('admin@test.go-shuttle.invalid');
    await cancelByStaff(booking.id, 0, admin.actor);
    expect((await voucher()).balanceCents).toBe(100_000);
    expect((await reload(booking.id)).voucherCents).toBe(0);
  });

  it('rejects an empty voucher', async () => {
    await getDb().update(discountCodes).set({ balanceCents: 0 }).where(eq(discountCodes.code, 'TEST-GUTSCHEIN-50'));
    await expect(createQuote(quoteInput({ discountCode: 'TEST-GUTSCHEIN-50' }), guest())).rejects.toMatchObject({ code: 'invalid_discount' });
  });
});

describe('protection against duplicates', () => {
  it('asks before the same ride is booked twice', async () => {
    await book();
    const quote = await createQuote(quoteInput(), guest());
    await expect(createBooking(bookingInput(quote.id), guest())).rejects.toMatchObject({ code: 'possible_duplicate' });
    const second = await createBooking(bookingInput(quote.id, { allowDuplicate: true }), guest());
    expect(second.booking.status).toBe('pending_payment');
  });

  it('allows only one open checkout and refunds a second payment', async () => {
    const { booking } = await book();
    const stripe = fakeStripe();
    await createCheckout(booking, null);
    const first = (await getDb().select().from(payments))[0]!;
    await createCheckout(booking, null);
    // The earlier session can no longer be paid.
    expect(stripe.expired).toEqual([first.providerSessionId]);
    const open = await getDb().select().from(payments).where(eq(payments.status, 'open'));
    expect(open).toHaveLength(1);

    const pay = (id: string, intent: string) => ({ id, payment_status: 'paid', amount_total: booking.grossCents, currency: 'eur', payment_intent: intent, metadata: { bookingId: booking.id } });
    await deliver('checkout.session.completed', pay(open[0]!.providerSessionId!, 'pi_1'));
    // Even if the old session were paid somehow, the money goes straight back.
    await deliver('checkout.session.completed', pay(first.providerSessionId!, 'pi_2'));
    expect(stripe.refunds).toEqual([{ payment_intent: 'pi_2' }]);
    expect((await reload(booking.id)).paymentStatus).toBe('paid');
    expect(await getDb().select().from(invoices)).toHaveLength(1);
  });
});

describe('price changes', () => {
  it('logs manual changes and bills the difference of an invoiced ride', async () => {
    const admin = await actorFor('admin@test.go-shuttle.invalid');
    const { booking } = await book();
    const paid = await confirmByPayment(booking);
    await expect(adjustPrice(paid.id, paid.grossCents! + 1000, 'Zusätzlicher Stopp', admin.actor, { finance: false })).rejects.toMatchObject({ code: 'finance_required' });
    await adjustPrice(paid.id, paid.grossCents! + 1000, 'Zusätzlicher Stopp', admin.actor, { finance: true });
    const after = await reload(paid.id);
    expect(after.grossCents).toBe(paid.grossCents! + 1000);
    expect(after.lines.at(-1)).toMatchObject({ code: 'adjustment', amountCents: 1000 });
    const all = await getDb().select().from(invoices);
    expect(all.map((i) => i.grossCents).sort((a, b) => a - b)).toEqual([1000, paid.grossCents!]);
    const [log] = await getDb().select().from(priceAdjustments);
    expect(log).toMatchObject({ kind: 'manual', status: 'applied', oldGrossCents: paid.grossCents, newGrossCents: paid.grossCents! + 1000, reason: 'Zusätzlicher Stopp' });
  });

  it('refunds a reduction of a paid ride', async () => {
    const admin = await actorFor('admin@test.go-shuttle.invalid');
    const { booking } = await book();
    const paid = await confirmByPayment(booking);
    const stripe = fakeStripe();
    await adjustPrice(paid.id, paid.grossCents! - 500, 'Kulanz', admin.actor, { finance: true });
    expect(stripe.refunds).toEqual([{ payment_intent: 'pi_main', amount: 500 }]);
    const credit = (await getDb().select().from(invoices)).find((i) => i.type === 'credit_note')!;
    expect(credit.grossCents).toBe(-500);
  });

  it('proposes waiting time beyond the free minutes and bills it after approval', async () => {
    const { booking } = await book(undefined, { pickupAt: weekday('10:00') });
    const paid = await confirmByPayment(booking);
    const [ride] = await ridesOf(paid.id);
    const [driver] = await getDb().select().from(drivers);
    const [vehicle] = await getDb().select().from(vehicles);
    const admin = await actorFor('admin@test.go-shuttle.invalid');
    await assignRide(ride!.id, { driverId: driver!.id, vehicleId: vehicle!.id, acknowledge: true }, admin.actor);
    const actor = (await actorFor('fahrer@test.go-shuttle.invalid')).actor;
    const driverId = driver!.id;
    await getDb().update(rides).set({ status: 'arrived', arrivedAt: new Date() }).where(eq(rides.id, ride!.id));
    await advanceRide(ride!.id, driverId, { to: 'passenger_on_board', odometerKm: 25_000, waitingMinutes: 40 }, actor);
    await advanceRide(ride!.id, driverId, { to: 'in_progress' }, actor);
    await advanceRide(ride!.id, driverId, { to: 'destination_reached' }, actor);
    await advanceRide(ride!.id, driverId, { to: 'completed', odometerKm: 25_030 }, actor);

    const [proposal] = await getDb().select().from(priceAdjustments);
    // 40 min recorded, 15 free (not an airport): 25 × 0.70 €.
    expect(proposal).toMatchObject({ kind: 'waiting', status: 'pending', minutes: 25, deltaCents: 25 * 70 });
    expect((await reload(paid.id)).grossCents).toBe(paid.grossCents);
    await decideAdjustment(proposal!.id, true, admin.actor, { finance: true });
    expect((await reload(paid.id)).grossCents).toBe(paid.grossCents! + 25 * 70);
  });
});

describe('group transfers', () => {
  it('plans several vehicles for one leg and judges seats together', async () => {
    const admin = await actorFor('admin@test.go-shuttle.invalid');
    const { booking } = await book(undefined, { passengers: 10, luggage: 10 }, { vehicleClass: 'group' });
    expect(booking.status).toBe('quote_requested');
    await getDb().update(bookings).set({ status: 'confirmed' }).where(eq(bookings.id, booking.id));
    const { createRides } = await import('@/server/booking/confirm');
    await createRides(await reload(booking.id), getDb());

    let list = await ridesOf(booking.id);
    await addVehicleSlot(list[0]!.id, admin.actor);
    list = await ridesOf(booking.id);
    expect(list.map((r) => r.unit)).toEqual([1, 2]);

    const [van] = await getDb().select().from(vehicles).where(eq(vehicles.plate, 'TEST-GS 103'));
    const findings = await checkAssignment(list[0]!.id, null, van!.id);
    expect(findings).toEqual(expect.arrayContaining([expect.objectContaining({ code: 'group_seats', detail: '7/10' })]));
    expect(findings.map((f) => f.code)).not.toContain('not_enough_seats');

    await removeVehicleSlot(list[1]!.id, admin.actor);
    expect(await ridesOf(booking.id)).toHaveLength(1);
  });
});

describe('changes to a booked ride', () => {
  const change = (booking: typeof bookings.$inferSelect, over: Record<string, unknown>) =>
    changeSchema.parse({ pickup: booking.pickup, dropoff: booking.dropoff, stops: booking.stops, pickupAt: weekday('10:00'), passengers: 1, luggage: 1, ...over });

  it('applies at once while nothing is paid yet', async () => {
    const { booking } = await book();
    const result = await requestChange(booking, change(booking, { dropoff: places.hamburgHbf }), guest());
    expect(result.outcome).toBe('applied');
    const after = await reload(booking.id);
    expect(after.dropoff!.address).toContain('Hamburg');
    expect(after.grossCents).toBeGreaterThan(booking.grossCents!);
    expect(after.status).toBe('pending_payment');
  });

  it('becomes a request once paid, and approval moves the ride and bills the difference', async () => {
    const admin = await actorFor('admin@test.go-shuttle.invalid');
    const { booking } = await book();
    const paid = await confirmByPayment(booking);
    const result = await requestChange(paid, change(paid, { pickupAt: weekday('15:30'), dropoff: places.hamburgHbf }), guest());
    expect(result.outcome).toBe('requested');
    expect((await reload(paid.id)).dropoff!.address).toBe(paid.dropoff!.address);
    await expect(requestChange(paid, change(paid, {}), guest())).rejects.toMatchObject({ code: 'change_open' });

    const request = (await openChangeRequest(paid.id))!;
    await decideChange(request.id, { approve: true }, admin.actor, { finance: true });
    const after = await reload(paid.id);
    expect(after.dropoff!.address).toContain('Hamburg');
    expect(after.grossCents).toBe(request.price.grossCents);
    const [ride] = await ridesOf(paid.id);
    expect(ride!.pickupAt.toISOString()).toBe(request.data.pickupAt);
    // The higher price is billed as a supplement to the paid invoice.
    const all = await getDb().select().from(invoices);
    expect(all).toHaveLength(2);
  });

  it('keeps the booking when dispatch declines', async () => {
    const admin = await actorFor('admin@test.go-shuttle.invalid');
    const { booking } = await book();
    const paid = await confirmByPayment(booking);
    await requestChange(paid, change(paid, { pickupAt: weekday('18:00') }), guest());
    const request = (await openChangeRequest(paid.id))!;
    await decideChange(request.id, { approve: false, response: 'Leider belegt.' }, admin.actor, { finance: true });
    expect((await reload(paid.id)).pickupAt.getTime()).toBe(paid.pickupAt.getTime());
    const [row] = await getDb().select().from(changeRequests);
    expect(row!.status).toBe('rejected');
  });
});

describe('phone bookings for companies', () => {
  it('uses the company terms and belongs to the company', async () => {
    const dispatcher = await actorFor('dispo@test.go-shuttle.invalid');
    const [company] = await getDb().select().from(companies);
    const actor = onBehalfOf(dispatcher.actor, company!);
    const quote = await createQuote(quoteInput(), actor);
    const { booking } = await createBooking(bookingInput(quote.id, { customerType: 'business', paymentMethod: 'invoice' }), actor, 'ops');
    expect(booking).toMatchObject({ companyId: company!.id, userId: null, status: 'confirmed', paymentMethod: 'invoice', source: 'ops' });
    expect(booking.lines.map((l) => l.code)).toContain('company_discount');
  });
});

import { eq } from 'drizzle-orm';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { guest } from '@/server/booking/context';
import { createQuote } from '@/server/booking/quote';
import { cancelByStaff, canViewBooking, createBooking, decideApproval, getBookingByReference, requestCancellation } from '@/server/booking/service';
import { closeDb, getDb } from '@/server/db';
import { bookings, invoices, notifications, payments, quotes, rides, vehicleClasses } from '@/server/db/schema';
import { createMonthlyStatement, invoicePdf } from '@/server/invoicing/service';
import { canViewInvoice } from '@/server/invoicing/access';
import { createCheckout, verifyStripeEvent } from '@/server/payments/stripe';
import { actorFor, book, bookingInput, deliver, fakeStripe, places, quoteInput, resetDatabase, signedEvent, weekday } from './helpers';

const one = async <T>(q: Promise<T[]>) => (await q)[0]!;
const reload = (id: string) => one(getDb().select().from(bookings).where(eq(bookings.id, id)));
const ridesOf = (id: string) => getDb().select().from(rides).where(eq(rides.bookingId, id));

beforeEach(resetDatabase);
afterAll(closeDb);

describe('quotes', () => {
  it('prices every class on the server', async () => {
    const quote = await createQuote(quoteInput(), guest());
    expect(quote.prices.map((p) => p.code)).toEqual(['business', 'first', 'business_van', 'premium_shuttle', 'group', 'vip_van']);
    // Group transfers are quoted individually; everything else gets an instant price.
    expect(quote.prices.filter((p) => p.code !== 'group').every((p) => (p.grossCents ?? 0) > 0)).toBe(true);
    expect(quote.prices.find((p) => p.code === 'group')).toMatchObject({ grossCents: null, onRequestReason: 'on_request_only' });
  });

  it('rejects past pickups and impossible returns', async () => {
    await expect(createQuote(quoteInput({ pickupAt: '2020-01-01T10:00' }), guest())).rejects.toMatchObject({ code: 'past_date' });
    await expect(createQuote(quoteInput({ tripType: 'return', returnAt: weekday('09:00'), pickupAt: weekday('10:00') }), guest())).rejects.toMatchObject({ code: 'return_before_pickup' });
  });

  it('ignores manipulated coordinates for a known address', async () => {
    const honest = await createQuote(quoteInput({ dropoff: places.hamburgHbf }), guest());
    const forged = await createQuote(quoteInput({ dropoff: { ...places.hamburgHbf, lat: places.bremenHbf.lat, lng: places.bremenHbf.lng } }), guest());
    expect(forged.prices[1]!.grossCents).toBe(honest.prices[1]!.grossCents);
  });
});

describe('booking and payment', () => {
  it('confirms only after a signed webhook', async () => {
    const stripe = fakeStripe();
    const { booking, accessToken, needsPayment } = await book();
    expect(needsPayment).toBe(true);
    expect(booking.status).toBe('pending_payment');
    expect(await ridesOf(booking.id)).toHaveLength(0);

    await createCheckout(booking, accessToken);
    // The amount sent to Stripe comes from the stored server price.
    expect(stripe.sessions[0]!.line_items![0]!.price_data!.unit_amount).toBe(booking.grossCents);
    expect((await reload(booking.id)).paymentStatus).toBe('open');

    const [payment] = await getDb().select().from(payments);
    const session = { id: payment!.providerSessionId, payment_status: 'paid', amount_total: booking.grossCents, currency: 'eur', payment_intent: 'pi_1', metadata: { bookingId: booking.id } };
    expect(await deliver('checkout.session.completed', session, 'evt_1')).toBe('processed');

    const paid = await reload(booking.id);
    expect(paid.status).toBe('confirmed');
    expect(paid.paymentStatus).toBe('paid');
    expect(await ridesOf(booking.id)).toHaveLength(1);
    const [invoice] = await getDb().select().from(invoices);
    expect(invoice).toMatchObject({ status: 'paid', grossCents: booking.grossCents });
    expect(invoice!.number).toMatch(/^RE-\d{4}-000001$/);
    const templates = (await getDb().select().from(notifications)).map((n) => n.template);
    expect(templates).toEqual(expect.arrayContaining(['booking_received', 'payment_received', 'booking_confirmed', 'invoice_issued']));

    // Redelivery has no further effect.
    expect(await deliver('checkout.session.completed', session, 'evt_1')).toBe('duplicate');
    expect(await getDb().select().from(invoices)).toHaveLength(1);
  });

  it('rejects forged webhooks', () => {
    const { payload } = signedEvent('checkout.session.completed', {});
    expect(() => verifyStripeEvent(payload, 't=1,v1=deadbeef')).toThrow('invalid_signature');
    expect(() => verifyStripeEvent(payload, null)).toThrow('invalid_signature');
    const signed = signedEvent('checkout.session.completed', { amount_total: 1 });
    expect(() => verifyStripeEvent(signed.payload.replace('1', '2'), signed.signature)).toThrow('invalid_signature');
  });

  it('does not confirm when the paid amount differs', async () => {
    fakeStripe();
    const { booking, accessToken } = await book();
    await createCheckout(booking, accessToken);
    await deliver('checkout.session.completed', { id: 'x', payment_status: 'paid', amount_total: 100, currency: 'eur', metadata: { bookingId: booking.id } });
    expect((await reload(booking.id)).status).toBe('pending_payment');
    expect(await ridesOf(booking.id)).toHaveLength(0);
  });

  it('returns the same booking for a resubmitted form', async () => {
    const quote = await createQuote(quoteInput(), guest());
    const input = bookingInput(quote.id);
    const a = await createBooking(input, guest());
    const b = await createBooking(input, guest());
    expect(b.booking.id).toBe(a.booking.id);
    expect(await getDb().select().from(bookings)).toHaveLength(1);
  });

  it('requires a fresh quote when rates changed or it expired', async () => {
    const quote = await createQuote(quoteInput(), guest());
    await getDb().update(vehicleClasses).set({ basePriceCents: 99_900 });
    await expect(createBooking(bookingInput(quote.id), guest())).rejects.toMatchObject({ code: 'price_changed' });
    await getDb().update(quotes).set({ expiresAt: new Date(Date.now() - 1000) });
    await expect(createBooking(bookingInput(quote.id), guest())).rejects.toMatchObject({ code: 'quote_expired' });
  });

  it('enforces class capacity', async () => {
    const quote = await createQuote(quoteInput({ passengers: 5 }), guest());
    await expect(createBooking(bookingInput(quote.id), guest())).rejects.toMatchObject({ code: 'capacity_exceeded' });
  });

  it('turns unpriceable trips into quote requests', async () => {
    const { booking } = await book(guest(), { dropoff: { address: 'München, Deutschland', lat: 48.1372, lng: 11.5755 } });
    expect(booking.status).toBe('quote_requested');
    expect(booking.grossCents).toBeNull();
  });

  it('gives guests access only with their secret link', async () => {
    const { booking, accessToken } = await book();
    await expect(getBookingByReference(booking.reference, guest())).rejects.toMatchObject({ status: 404 });
    await expect(getBookingByReference(booking.reference, guest(), 'wrong')).rejects.toMatchObject({ status: 404 });
    expect((await getBookingByReference(booking.reference, guest(), accessToken)).id).toBe(booking.id);
    const { actor: other } = await actorFor('kunde@test.go-shuttle.invalid');
    expect(canViewBooking(booking, other)).toBe(false);
  });
});

describe('business customers', () => {
  const business = { customerType: 'business' as const, paymentMethod: 'invoice' as const };

  it('confirms invoice bookings immediately and isolates tenants', async () => {
    const { actor: owner } = await actorFor('firma@test.go-shuttle.invalid');
    const { booking } = await book(owner, {}, business);
    expect(booking.status).toBe('confirmed');
    expect(booking.companyId).toBe(owner.company!.id);
    expect(booking.lines.map((l) => l.code)).toContain('company_discount');
    const { actor: outsider } = await actorFor('kunde@test.go-shuttle.invalid');
    expect(canViewBooking(booking, outsider)).toBe(false);
    expect(canViewBooking(booking, { ...owner, company: { ...owner.company!, id: '00000000-0000-0000-0000-000000000000' } })).toBe(false);
  });

  it('does not allow invoice payment for private customers', async () => {
    const { actor } = await actorFor('kunde@test.go-shuttle.invalid');
    await expect(book(actor, {}, { paymentMethod: 'invoice' })).rejects.toMatchObject({ code: 'invoice_not_allowed' });
    await expect(book(guest(), {}, { paymentMethod: 'invoice' })).rejects.toMatchObject({ code: 'invoice_not_allowed' });
  });

  it('routes traveller bookings through approval', async () => {
    const { actor: traveller } = await actorFor('mitarbeiter@test.go-shuttle.invalid');
    const { actor: owner } = await actorFor('firma@test.go-shuttle.invalid');
    const { booking } = await book(traveller, {}, business);
    expect(booking.status).toBe('pending_approval');
    await expect(decideApproval(booking.id, true, traveller)).rejects.toMatchObject({ status: 404 });
    expect((await decideApproval(booking.id, true, owner)).status).toBe('confirmed');
    await expect(decideApproval(booking.id, true, owner)).rejects.toMatchObject({ code: 'invalid_transition' });
  });

  it('enforces the credit limit', async () => {
    const { actor } = await actorFor('firma@test.go-shuttle.invalid');
    const { companies } = await import('@/server/db/schema');
    await getDb().update(companies).set({ creditLimitCents: 100 });
    await expect(book(actor, {}, business)).rejects.toMatchObject({ code: 'credit_limit_exceeded' });
  });

  it('creates one consolidated statement and a readable PDF', async () => {
    const { actor } = await actorFor('firma@test.go-shuttle.invalid');
    const first = await book(actor, {}, business);
    await book(actor, { pickupAt: weekday('12:00') }, business);
    await getDb().update(bookings).set({ status: 'completed' });
    const month = first.booking.pickupAt.toISOString().slice(0, 7);
    const statement = await createMonthlyStatement(actor.company!.id, month);
    expect(statement!.bookingIds).toHaveLength(2);
    expect(statement!.netCents + statement!.vatCents).toBe(statement!.grossCents);
    expect(statement!.number).toMatch(/^SR-/);
    expect(await createMonthlyStatement(actor.company!.id, month)).toBeNull();

    expect((await invoicePdf(statement!)).subarray(0, 5).toString()).toBe('%PDF-');
    expect(await canViewInvoice(statement!, actor)).toBe(true);
    const { actor: traveller } = await actorFor('mitarbeiter@test.go-shuttle.invalid');
    expect(await canViewInvoice(statement!, traveller)).toBe(false);
    expect(await canViewInvoice(statement!, guest())).toBe(false);
  });
});

describe('cancellation', () => {
  it('cancels free of charge in time and issues a credit note for invoiced rides', async () => {
    const stripe = fakeStripe();
    const { booking, accessToken } = await book();
    await createCheckout(booking, accessToken);
    const [payment] = await getDb().select().from(payments);
    await deliver('checkout.session.completed', { id: payment!.providerSessionId, payment_status: 'paid', amount_total: booking.grossCents, currency: 'eur', payment_intent: 'pi_9', metadata: { bookingId: booking.id } });

    const result = await requestCancellation(await reload(booking.id), 'Plan geändert', guest());
    expect(result).toEqual({ outcome: 'cancelled', feeCents: 0 });
    expect((await reload(booking.id)).status).toBe('cancelled');
    expect((await ridesOf(booking.id))[0]!.status).toBe('cancelled');
    expect(stripe.refunds[0]).toMatchObject({ payment_intent: 'pi_9', amount: booking.grossCents });
    const credit = (await getDb().select().from(invoices)).find((i) => i.type === 'credit_note')!;
    expect(credit.grossCents).toBe(-booking.grossCents!);
  });

  it('turns late cancellations into a request that staff decides', async () => {
    const { actor } = await actorFor('firma@test.go-shuttle.invalid');
    const { actor: staff } = await actorFor('dispo@test.go-shuttle.invalid');
    const { booking } = await book(actor, {}, { customerType: 'business', paymentMethod: 'invoice' });
    await getDb().update(bookings).set({ pickupAt: new Date(Date.now() + 3600_000) });
    const result = await requestCancellation(await reload(booking.id), 'zu spät', actor);
    expect(result.outcome).toBe('requested');
    expect(result.feeCents).toBe(booking.grossCents);
    expect((await reload(booking.id)).status).toBe('confirmed');
    await cancelByStaff(booking.id, 1000, staff);
    expect(await reload(booking.id)).toMatchObject({ status: 'cancelled', cancellationFeeCents: 1000 });
  });
});

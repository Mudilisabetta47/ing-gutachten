/**
 * Stripe Checkout (card, Apple Pay, Google Pay). A booking counts as paid only
 * after a webhook whose signature was verified – never because the browser
 * returned to the success page.
 */
import { and, eq, sql } from 'drizzle-orm';
import Stripe from 'stripe';
import { formatMoney } from '@/shared/money';
import { audit } from '../audit';
import { confirmBooking } from '../booking/confirm';
import { bookingMailData } from '../booking/mail';
import { getProviderSettings, isPlaceholder } from '../content/queries';
import { getDb } from '../db';
import { bookings, payments, stripeEvents, users } from '../db/schema';
import { env, stripeConfigured } from '../env';
import { ApiError, badRequest, conflict, notFound } from '../http/errors';
import { invoiceBooking } from '../invoicing/service';
import { enqueueNotification } from '../notifications/outbox';
import { localePrefix } from '../auth/service';

type Booking = typeof bookings.$inferSelect;

let client: Stripe | null = null;

export function stripe(): Stripe {
  if (client) return client;
  if (!stripeConfigured()) throw new ApiError(503, 'payment_unavailable');
  client = new Stripe(env().STRIPE_SECRET_KEY!);
  return client;
}

/** For tests: replace the API client (webhook signatures are still verified for real). */
export function setStripeClient(next: Stripe | null) {
  client = next;
}

export async function createCheckout(booking: Booking, accessToken: string | null): Promise<string> {
  if (booking.paymentStatus === 'paid') throw conflict('already_paid');
  if (booking.status !== 'pending_payment' || booking.grossCents == null) throw conflict('invalid_transition');
  const api = stripe();
  const base = `${env().APP_URL}${localePrefix(booking.locale)}/${booking.locale === 'de' ? 'buchung' : 'booking'}/${booking.reference}`;
  const query = accessToken ? `token=${accessToken}&` : '';
  const session = await api.checkout.sessions.create({
    mode: 'payment',
    allowed_payment_method_types: ['card'], // Apple Pay and Google Pay are offered as card wallets on supported devices
    customer_email: booking.contactEmail,
    client_reference_id: booking.id,
    locale: booking.locale === 'de' ? 'de' : 'en',
    line_items: [
      {
        quantity: 1,
        price_data: {
          currency: 'eur',
          unit_amount: booking.grossCents,
          product_data: { name: `GO-SHUTTLE ${booking.reference}`, description: `${booking.pickup.address}${booking.dropoff ? ` → ${booking.dropoff.address}` : ''}`.slice(0, 500) },
        },
      },
    ],
    metadata: { bookingId: booking.id, reference: booking.reference },
    payment_intent_data: { metadata: { bookingId: booking.id, reference: booking.reference } },
    success_url: `${base}?${query}checkout=success`,
    cancel_url: `${base}?${query}checkout=cancelled`,
    expires_at: Math.floor(Date.now() / 1000) + 60 * 60,
  });
  await getDb().insert(payments).values({
    bookingId: booking.id,
    provider: 'stripe',
    providerSessionId: session.id,
    status: 'open',
    amountCents: booking.grossCents,
  });
  await getDb().update(bookings).set({ paymentMethod: 'online' }).where(eq(bookings.id, booking.id));
  if (!session.url) throw new ApiError(502, 'payment_unavailable');
  return session.url;
}

export function verifyStripeEvent(payload: string, signature: string | null): Stripe.Event {
  const secret = env().STRIPE_WEBHOOK_SECRET;
  if (!secret) throw new ApiError(503, 'payment_unavailable');
  if (!signature) throw badRequest('invalid_signature');
  try {
    return Stripe.webhooks.constructEvent(payload, signature, secret);
  } catch {
    throw badRequest('invalid_signature');
  }
}

/** Idempotent: every Stripe event id is processed at most once, atomically with its effects. */
export async function handleStripeEvent(event: Stripe.Event): Promise<'processed' | 'duplicate' | 'ignored'> {
  return getDb().transaction(async (tx) => {
    const inserted = await tx.insert(stripeEvents).values({ id: event.id, type: event.type }).onConflictDoNothing().returning();
    if (!inserted.length) return 'duplicate';

    if (event.type === 'checkout.session.completed' || event.type === 'checkout.session.async_payment_succeeded') {
      const session = event.data.object;
      if (session.payment_status !== 'paid') {
        await tx.update(payments).set({ status: 'processing' }).where(eq(payments.providerSessionId, session.id));
        return 'processed';
      }
      const bookingId = session.metadata?.bookingId;
      if (!bookingId) return 'ignored';
      const [booking] = await tx.select().from(bookings).where(eq(bookings.id, bookingId)).for('update');
      if (!booking) return 'ignored';

      const intent = typeof session.payment_intent === 'string' ? session.payment_intent : (session.payment_intent?.id ?? null);
      await tx.update(payments).set({ status: 'paid', providerPaymentIntentId: intent }).where(eq(payments.providerSessionId, session.id));

      const amountOk = session.amount_total === booking.grossCents && session.currency === 'eur';
      const stateOk = booking.status === 'pending_payment' && booking.paymentStatus !== 'paid';
      if (!amountOk || !stateOk) {
        // Money arrived but does not fit the booking: flag it for a human instead of confirming.
        await audit({ actorUserId: null, action: 'payment.mismatch', entity: 'booking', entityId: booking.id, data: { amount: session.amount_total, expected: booking.grossCents, status: booking.status, session: session.id } }, tx);
        const provider = await getProviderSettings();
        if (!isPlaceholder(provider.email)) {
          await enqueueNotification({ template: 'staff_alert', to: provider.email, locale: 'de', data: { title: `Zahlung prüfen: ${booking.reference}`, body: `Eine Zahlung passt nicht zum Buchungsstand (Status ${booking.status}). Bitte prüfen und ggf. erstatten.`, url: `${env().APP_URL}/ops/bookings/${booking.id}` } }, tx);
        }
        return 'processed';
      }

      await tx.update(bookings).set({ paymentStatus: 'paid', paymentMethod: 'online' }).where(eq(bookings.id, booking.id));
      await enqueueNotification({ template: 'payment_received', to: booking.contactEmail, locale: booking.locale, data: { ...bookingMailData(booking), price: formatMoney(booking.grossCents!, booking.locale) } }, tx);
      const confirmed = await confirmBooking(booking.id, tx);
      await invoiceBooking({ ...confirmed, paymentStatus: 'paid' }, { paid: true }, tx);
      await audit({ actorUserId: null, action: 'payment.succeeded', entity: 'booking', entityId: booking.id, data: { session: session.id, amount: session.amount_total } }, tx);
      return 'processed';
    }

    if (event.type === 'checkout.session.async_payment_failed' || event.type === 'checkout.session.expired') {
      const session = event.data.object;
      await tx.update(payments).set({ status: 'failed' }).where(eq(payments.providerSessionId, session.id));
      const bookingId = session.metadata?.bookingId;
      if (bookingId && event.type === 'checkout.session.async_payment_failed') {
        await tx.update(bookings).set({ paymentStatus: 'failed' }).where(and(eq(bookings.id, bookingId), eq(bookings.status, 'pending_payment')));
      }
      return 'processed';
    }

    if (event.type === 'charge.refunded') {
      const charge = event.data.object;
      const intent = typeof charge.payment_intent === 'string' ? charge.payment_intent : charge.payment_intent?.id;
      if (!intent) return 'ignored';
      const [payment] = await tx.select().from(payments).where(eq(payments.providerPaymentIntentId, intent));
      if (!payment) return 'ignored';
      const status = charge.amount_refunded >= payment.amountCents ? 'refunded' : 'partially_refunded';
      await tx.update(payments).set({ status, refundedCents: charge.amount_refunded }).where(eq(payments.id, payment.id));
      if (payment.bookingId) await tx.update(bookings).set({ paymentStatus: status }).where(eq(bookings.id, payment.bookingId));
      return 'processed';
    }

    return 'ignored';
  });
}

/** Issues a refund at Stripe. The booking's status follows from the `charge.refunded` webhook. */
export async function refundBooking(bookingId: string, amountCents: number): Promise<boolean> {
  const [payment] = await getDb()
    .select()
    .from(payments)
    .where(and(eq(payments.bookingId, bookingId), eq(payments.provider, 'stripe'), sql`${payments.providerPaymentIntentId} is not null`, sql`${payments.status} in ('paid','partially_refunded')`));
  if (!payment || amountCents <= 0) return false;
  await stripe().refunds.create(
    { payment_intent: payment.providerPaymentIntentId!, amount: Math.min(amountCents, payment.amountCents - payment.refundedCents) },
    { idempotencyKey: `refund-${payment.id}-${amountCents}` },
  );
  return true;
}

export async function paymentMethodsForUser(userId: string) {
  const [user] = await getDb().select().from(users).where(eq(users.id, userId));
  if (!user) throw notFound();
  if (!stripeConfigured()) return { configured: false as const, methods: [] };
  if (!user.stripeCustomerId) return { configured: true as const, methods: [] };
  const list = await stripe().paymentMethods.list({ customer: user.stripeCustomerId, type: 'card' });
  return { configured: true as const, methods: list.data.map((m) => ({ id: m.id, brand: m.card?.brand ?? '', last4: m.card?.last4 ?? '', expMonth: m.card?.exp_month, expYear: m.card?.exp_year })) };
}

/** Stripe-hosted portal where customers manage saved cards. */
export async function billingPortalUrl(userId: string, returnUrl: string) {
  const db = getDb();
  const [user] = await db.select().from(users).where(eq(users.id, userId));
  if (!user) throw notFound();
  let customerId = user.stripeCustomerId;
  if (!customerId) {
    const customer = await stripe().customers.create({ email: user.email, name: `${user.firstName} ${user.lastName}`.trim() });
    customerId = customer.id;
    await db.update(users).set({ stripeCustomerId: customerId }).where(eq(users.id, userId));
  }
  const session = await stripe().billingPortal.sessions.create({ customer: customerId, return_url: returnUrl });
  return session.url;
}

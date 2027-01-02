import { sql } from 'drizzle-orm';
import Stripe from 'stripe';
import { actorFromSession } from '@/server/booking/context';
import { createQuote } from '@/server/booking/quote';
import { createBooking } from '@/server/booking/service';
import { findSession, createSession } from '@/server/auth/session';
import { getDb } from '@/server/db';
import { users } from '@/server/db/schema';
import { handleStripeEvent, setStripeClient, verifyStripeEvent } from '@/server/payments/stripe';
import { resetRateLimits } from '@/server/security/rate-limit';
import { seedBase, seedDemo } from '@/server/seed';
import { bookingSchema, quoteRequestSchema, type BookingInput, type QuoteRequestInput } from '@/shared/booking-schema';
import { addDays, berlinParts } from '@/shared/time';

export async function resetDatabase() {
  const db = getDb();
  const { rows } = await db.execute<{ tablename: string }>(sql`select tablename from pg_tables where schemaname = 'public'`);
  await db.execute(sql.raw(`truncate ${rows.map((r) => `"${r.tablename}"`).join(',')} restart identity cascade`));
  resetRateLimits();
  await seedBase();
  await seedDemo();
}

/** The next Wednesday at least a week away – no weekend or night surcharge. */
export function weekday(time = '10:00', offset = 7) {
  let day = addDays(berlinParts(new Date()).isoDate, offset);
  while (new Date(`${day}T12:00:00Z`).getUTCDay() !== 3 || /-(01-01|05-01|10-03|10-31|12-2[56])$/.test(day)) day = addDays(day, 1);
  return `${day}T${time}`;
}

export const places = {
  bremenHbf: { address: 'Bremen Hauptbahnhof, Bahnhofsplatz 15, 28195 Bremen', lat: 53.0831, lng: 8.8138, placeId: 'dev:0' },
  uebersee: { address: 'Überseestadt, 28217 Bremen', lat: 53.0965, lng: 8.7625, placeId: 'dev:1' },
  hamburgHbf: { address: 'Hamburg Hauptbahnhof, Hachmannplatz 16, 20099 Hamburg', lat: 53.5528, lng: 10.0067, placeId: 'dev:2' },
  airportBre: { address: 'Flughafen Bremen (BRE)', lat: 53.0475, lng: 8.7867, placeId: 'dev:10' },
};

export async function actorFor(email: string) {
  const [user] = await getDb().select().from(users).where(sql`lower(${users.email}) = ${email}`);
  const { token } = await createSession(user!.id, { mfaVerified: true });
  return { actor: actorFromSession(await findSession(token)), token, user: user! };
}

export const quoteInput = (over: Partial<QuoteRequestInput> = {}) =>
  quoteRequestSchema.parse({ tripType: 'one_way', pickup: places.bremenHbf, dropoff: places.airportBre, pickupAt: weekday(), passengers: 1, luggage: 1, ...over });

let counter = 0;
export const bookingInput = (quoteId: string, over: Partial<BookingInput> = {}) =>
  bookingSchema.parse({
    quoteId,
    vehicleClass: 'business',
    customerType: 'private',
    contactName: 'Test Person',
    contactEmail: 'gast@example.com',
    contactPhone: '+49 170 0000000',
    paymentMethod: 'online',
    acceptTerms: true,
    idempotencyKey: `test-key-${Date.now()}-${counter++}-abcdef`,
    ...over,
  });

export async function book(actor = actorFromSession(null), quote: Partial<QuoteRequestInput> = {}, booking: Partial<BookingInput> = {}) {
  const created = await createQuote(quoteInput(quote), actor);
  return { quote: created, ...(await createBooking(bookingInput(created.id, booking), actor)) };
}

/** Stripe API stub: only session creation and refunds are faked; signatures stay real. */
export function fakeStripe() {
  const calls: { sessions: Stripe.Checkout.SessionCreateParams[]; refunds: Stripe.RefundCreateParams[]; expired: string[] } = { sessions: [], refunds: [], expired: [] };
  const status = new Map<string, 'open' | 'complete' | 'expired'>();
  setStripeClient({
    checkout: {
      sessions: {
        create: async (params: Stripe.Checkout.SessionCreateParams) => {
          calls.sessions.push(params);
          const id = `cs_test_${calls.sessions.length}_${Date.now()}`;
          status.set(id, 'open');
          return { id, url: 'https://checkout.stripe.test/session' };
        },
        retrieve: async (id: string) => ({ id, status: status.get(id) ?? 'open' }),
        expire: async (id: string) => {
          status.set(id, 'expired');
          calls.expired.push(id);
          return { id, status: 'expired' };
        },
      },
    },
    refunds: {
      create: async (params: Stripe.RefundCreateParams) => {
        calls.refunds.push(params);
        return { id: 're_test' };
      },
    },
  } as unknown as Stripe);
  return calls;
}

export function signedEvent(type: string, object: Record<string, unknown>, id = `evt_${Math.random().toString(36).slice(2)}`) {
  const payload = JSON.stringify({ id, object: 'event', type, data: { object } });
  const signature = Stripe.webhooks.generateTestHeaderString({ payload, secret: 'whsec_test_dummy' });
  return { payload, signature };
}

export async function deliver(type: string, object: Record<string, unknown>, id?: string) {
  const { payload, signature } = signedEvent(type, object, id);
  return handleStripeEvent(verifyStripeEvent(payload, signature));
}

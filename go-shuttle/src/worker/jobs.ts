/** Scheduled maintenance. Every job is idempotent and safe to run repeatedly. */
import { and, eq, inArray, isNull, lt, sql } from 'drizzle-orm';
import { addDays, berlinParts, formatDate } from '@/shared/time';
import { getProviderSettings, isPlaceholder } from '../server/content/queries';
import { getDb } from '../server/db';
import { authTokens, bookings, documents, positions, quotes, rides, sessions, stripeEvents } from '../server/db/schema';
import { env } from '../server/env';
import { runMonthlyStatements } from '../server/invoicing/service';
import { enqueueNotification } from '../server/notifications/outbox';
import { expiringItems } from '../server/reporting/stats';
import { notifyDelay, DELAY_THRESHOLD_MIN } from '../server/rides/service';

/** Rides that are due soon but not started: warn the customer once. */
export async function checkDelays(now = new Date()) {
  const overdue = await getDb()
    .select({ id: rides.id, pickupAt: rides.pickupAt })
    .from(rides)
    .where(and(inArray(rides.status, ['assigned', 'accepted']), isNull(rides.delayNotifiedAt), lt(rides.pickupAt, new Date(now.getTime() - DELAY_THRESHOLD_MIN * 60_000))));
  for (const ride of overdue) {
    // Ignore stale data: older rides are handled by dispatch, not by an automatic mail.
    const minutes = Math.round((now.getTime() - ride.pickupAt.getTime()) / 60_000);
    if (minutes <= 120) await notifyDelay(ride.id, minutes);
  }
  return overdue.length;
}

/** One digest per day to the control room about documents expiring within 30 days. */
export async function sendExpiryDigest(now = new Date()) {
  const items = await expiringItems(30, now);
  const provider = await getProviderSettings();
  if (!items.length || isPlaceholder(provider.email)) return 0;
  const today = berlinParts(now).isoDate;
  const title = `Ablaufende Nachweise (${items.length}) – ${formatDate(today, 'de')}`;
  const [exists] = await getDb().execute<{ n: number }>(sql`select count(*)::int as n from notifications where template = 'document_expiring' and data->>'title' = ${title}`).then((r) => r.rows);
  if (exists?.n) return 0;
  await enqueueNotification({
    template: 'document_expiring',
    to: provider.email,
    locale: 'de',
    data: { title, body: items.slice(0, 40).map((i) => `${i.label}: ${i.what} – ${formatDate(i.date, 'de')}`).join('\n'), url: `${env().APP_URL}/ops` },
  });
  await getDb().update(documents).set({ reminderSentAt: now }).where(and(isNull(documents.reminderSentAt), sql`${documents.validUntil} <= ${addDays(today, 30)}`));
  return items.length;
}

/** Data minimisation: old positions, quotes, sessions, tokens and webhook ids. */
export async function purge(now = new Date()) {
  const db = getDb();
  const days = (n: number) => new Date(now.getTime() - n * 86_400_000);
  await db.delete(positions).where(lt(positions.recordedAt, days(env().LOCATION_RETENTION_DAYS)));
  await db.delete(quotes).where(and(lt(quotes.expiresAt, days(1)), sql`not exists (select 1 from ${bookings} b where b.quote_id = ${quotes.id})`));
  await db.delete(sessions).where(lt(sessions.expiresAt, now));
  await db.delete(authTokens).where(lt(authTokens.expiresAt, days(1)));
  await db.delete(stripeEvents).where(lt(stripeEvents.receivedAt, days(90)));
}

/** Expires unpaid online bookings whose pickup time has passed. */
export async function expireUnpaid(now = new Date()) {
  const rows = await getDb()
    .update(bookings)
    .set({ status: 'cancelled', cancelledAt: now, cancellationReason: 'Zahlung nicht eingegangen / payment not received' })
    .where(and(eq(bookings.status, 'pending_payment'), eq(bookings.paymentStatus, 'open'), eq(bookings.paymentMethod, 'online'), lt(bookings.pickupAt, now)))
    .returning({ id: bookings.id });
  return rows.length;
}

/** On the first day of a month, bill the previous one. Safe to call daily. */
export async function monthlyStatements(now = new Date()) {
  const today = berlinParts(now).isoDate;
  if (!today.endsWith('-01')) return 0;
  return (await runMonthlyStatements(addDays(today, -1).slice(0, 7))).length;
}

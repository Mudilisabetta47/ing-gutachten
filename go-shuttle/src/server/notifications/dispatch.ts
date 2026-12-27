import { and, eq, inArray, lte, sql } from 'drizzle-orm';
import { after } from 'next/server';
import { getDb } from '../db';
import { notifications } from '../db/schema';
import { getProviderSettings } from '../content/queries';
import { env } from '../env';
import { reportError } from '../monitoring';
import { sendEmail, sendSms } from './senders';
import { renderTemplate, type TemplateName } from './templates';

const MAX_ATTEMPTS = 5;

/**
 * Delivers due notifications. Rows are claimed with SKIP LOCKED so several
 * workers never send the same message twice.
 */
export async function processOutbox(limit = 25): Promise<number> {
  const db = getDb();
  const claimed = await db.transaction(async (tx) => {
    // A crash while sending leaves rows in "sending"; reclaim them after ten minutes.
    await tx.execute(sql`update notifications set status = 'pending' where status = 'sending' and send_after < now() - interval '10 minutes'`);
    const due = await tx
      .select({ id: notifications.id })
      .from(notifications)
      .where(and(eq(notifications.status, 'pending'), lte(notifications.sendAfter, new Date())))
      .orderBy(notifications.sendAfter)
      .limit(limit)
      .for('update', { skipLocked: true });
    if (!due.length) return [];
    return tx
      .update(notifications)
      .set({ status: 'sending', sendAfter: new Date() })
      .where(inArray(notifications.id, due.map((d) => d.id)))
      .returning();
  });
  if (!claimed.length) return 0;

  const provider = await getProviderSettings();
  const footer = { legalName: provider.legalName, address: `${provider.street}, ${provider.zip} ${provider.city}`, url: env().APP_URL };

  for (const row of claimed) {
    try {
      const mail = renderTemplate(row.template as TemplateName, row.locale, row.data, footer);
      const result = row.channel === 'sms' ? (mail.sms ? await sendSms(row.recipient, mail.sms) : { status: 'skipped' as const, detail: 'no SMS text' }) : await sendEmail(row.recipient, mail);
      await db
        .update(notifications)
        .set({ status: result.status, sentAt: result.status === 'sent' ? new Date() : null, lastError: result.detail ?? null, attempts: row.attempts + 1 })
        .where(eq(notifications.id, row.id));
    } catch (error) {
      const attempts = row.attempts + 1;
      reportError(error, { where: 'outbox', notification: row.id });
      await db
        .update(notifications)
        .set({
          status: attempts >= MAX_ATTEMPTS ? 'failed' : 'pending',
          attempts,
          lastError: (error as Error).message.slice(0, 500),
          sendAfter: new Date(Date.now() + 2 ** attempts * 60_000),
        })
        .where(eq(notifications.id, row.id));
    }
  }
  return claimed.length;
}

/** Sends right after the HTTP response; the worker remains the safety net. */
export function flushNotificationsSoon() {
  const run = async () => {
    try {
      const { kickWorker } = await import('../queue');
      if (!(await kickWorker())) await processOutbox();
    } catch (error) {
      reportError(error, { where: 'flushNotifications' });
    }
  };
  try {
    after(run);
  } catch {
    void run(); // outside a request (scripts, tests)
  }
}

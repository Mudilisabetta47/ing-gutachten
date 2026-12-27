/**
 * Transactional outbox: notifications are written in the same transaction as
 * the business change and delivered afterwards by the worker.
 */
import { getDb, type DbOrTx } from '../db';
import { notifications } from '../db/schema';
import type { TemplateName } from './templates';

export type NotificationInput = {
  template: TemplateName;
  to: string;
  locale: string;
  data: Record<string, unknown>;
  channel?: 'email' | 'sms';
  sendAfter?: Date;
};

export async function enqueueNotification(input: NotificationInput, db: DbOrTx = getDb()) {
  await db.insert(notifications).values({
    channel: input.channel ?? 'email',
    recipient: input.to,
    template: input.template,
    locale: input.locale,
    data: input.data,
    sendAfter: input.sendAfter ?? new Date(),
  });
}

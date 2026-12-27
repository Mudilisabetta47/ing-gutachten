import { getDb } from '../db';
import { messages, supportTickets } from '../db/schema';
import { enqueueNotification } from '../notifications/outbox';
import { getProviderSettings, isPlaceholder } from './queries';

export async function createContactRequest(input: { name: string; email: string; subject: string; message: string; locale: string; userId?: string | null; bookingId?: string | null }) {
  const db = getDb();
  const provider = await getProviderSettings();
  return db.transaction(async (tx) => {
    const [ticket] = await tx
      .insert(supportTickets)
      .values({ userId: input.userId ?? null, bookingId: input.bookingId ?? null, contactName: input.name, contactEmail: input.email, subject: input.subject })
      .returning();
    await tx.insert(messages).values({ ticketId: ticket!.id, senderUserId: input.userId ?? null, fromStaff: false, body: input.message });
    await enqueueNotification({ template: 'contact_received', to: input.email, locale: input.locale, data: { name: input.name, subject: input.subject } }, tx);
    if (!isPlaceholder(provider.email)) {
      await enqueueNotification(
        { template: 'staff_alert', to: provider.email, locale: 'de', data: { title: `Neue Kontaktanfrage: ${input.subject}`, body: `${input.name} <${input.email}>\n\n${input.message}` } },
        tx,
      );
    }
    return ticket!;
  });
}

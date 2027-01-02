/** Internal notes of the control room on a booking – never shown to customers. */
import { asc, eq } from 'drizzle-orm';
import { audit } from '../audit';
import { getDb } from '../db';
import { bookings, messages, users } from '../db/schema';
import { notFound } from '../http/errors';
import { publish } from '../realtime';
import type { Actor } from './context';

export async function bookingNotes(bookingId: string) {
  return getDb()
    .select({ id: messages.id, body: messages.body, createdAt: messages.createdAt, firstName: users.firstName, lastName: users.lastName })
    .from(messages)
    .leftJoin(users, eq(users.id, messages.senderUserId))
    .where(eq(messages.bookingId, bookingId))
    .orderBy(asc(messages.createdAt));
}

export async function addBookingNote(bookingId: string, body: string, actor: Actor) {
  const [booking] = await getDb().select({ id: bookings.id }).from(bookings).where(eq(bookings.id, bookingId));
  if (!booking) throw notFound();
  await getDb().insert(messages).values({ bookingId, senderUserId: actor.userId, fromStaff: true, body });
  await audit({ actorUserId: actor.userId, action: 'booking.note_added', entity: 'booking', entityId: bookingId, ip: actor.ip });
  await publish({ topic: 'ops', type: 'note', bookingId });
}

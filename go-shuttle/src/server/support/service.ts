import { and, asc, desc, eq, gte, inArray, isNull, lte } from 'drizzle-orm';
import { getDb } from '../db';
import { drivers, messages, rides, shifts, supportTickets, users } from '../db/schema';
import { audit } from '../audit';
import type { Actor } from '../booking/context';
import { LIVE_STATUSES } from '../tracking';
import { env } from '../env';
import { notFound } from '../http/errors';
import { enqueueNotification } from '../notifications/outbox';
import { publish } from '../realtime';

export const ticketsForUser = (userId: string) => getDb().select().from(supportTickets).where(eq(supportTickets.userId, userId)).orderBy(desc(supportTickets.updatedAt));
export const allTickets = () => getDb().select().from(supportTickets).orderBy(desc(supportTickets.updatedAt)).limit(200);

export async function ticketThread(ticketId: string, userId?: string) {
  const db = getDb();
  const [ticket] = await db.select().from(supportTickets).where(eq(supportTickets.id, ticketId));
  if (!ticket || (userId && ticket.userId !== userId)) throw notFound();
  const thread = await db.select().from(messages).where(eq(messages.ticketId, ticketId)).orderBy(asc(messages.createdAt));
  return { ticket, messages: thread };
}

export async function replyToTicket(ticketId: string, body: string, senderUserId: string, fromStaff: boolean) {
  const { ticket } = await ticketThread(ticketId, fromStaff ? undefined : senderUserId);
  const db = getDb();
  await db.transaction(async (tx) => {
    await tx.insert(messages).values({ ticketId, senderUserId, fromStaff, body });
    await tx.update(supportTickets).set({ status: fromStaff ? 'answered' : 'open', updatedAt: new Date() }).where(eq(supportTickets.id, ticketId));
    if (fromStaff) {
      await enqueueNotification({ template: 'staff_alert', to: ticket.contactEmail, locale: 'de', data: { title: `Antwort: ${ticket.subject}`, body, url: ticket.userId ? `${env().APP_URL}/account/support` : '' } }, tx);
    }
  });
}

export const closeTicket = (ticketId: string) => getDb().update(supportTickets).set({ status: 'closed' }).where(eq(supportTickets.id, ticketId));

/* ───────────── Driver ↔ dispatch chat ───────────── */

export async function driverThread(driverId: string, reader: 'staff' | 'driver') {
  const db = getDb();
  await db
    .update(messages)
    .set({ readAt: new Date() })
    .where(and(eq(messages.driverId, driverId), eq(messages.fromStaff, reader === 'driver'), isNull(messages.readAt)));
  const rows = await db.select().from(messages).where(eq(messages.driverId, driverId)).orderBy(desc(messages.createdAt)).limit(200);
  return rows.reverse();
}

export async function sendDriverMessage(driverId: string, body: string, senderUserId: string, fromStaff: boolean) {
  const [driver] = await getDb().select().from(drivers).where(eq(drivers.id, driverId));
  if (!driver) throw notFound();
  await getDb().insert(messages).values({ driverId, senderUserId, fromStaff, body });
  await publish({ topic: `driver:${driverId}`, type: 'message' });
  await publish({ topic: 'ops', type: 'message', driverId });
}

export const unreadFromDrivers = () =>
  getDb()
    .select({ driverId: messages.driverId, first: users.firstName, last: users.lastName, id: messages.id })
    .from(messages)
    .innerJoin(drivers, eq(drivers.id, messages.driverId))
    .innerJoin(users, eq(users.id, drivers.userId))
    .where(and(eq(messages.fromStaff, false), isNull(messages.readAt)));

/** One message to every driver who is on shift or driving right now. */
export async function broadcastToDrivers(body: string, actor: Actor) {
  const db = getDb();
  const now = new Date();
  const [onShift, driving] = await Promise.all([
    db.select({ id: shifts.driverId }).from(shifts).where(and(lte(shifts.startsAt, now), gte(shifts.endsAt, now))),
    db.select({ id: rides.driverId }).from(rides).where(inArray(rides.status, LIVE_STATUSES)),
  ]);
  const ids = [...new Set([...onShift, ...driving].flatMap((r) => (r.id ? [r.id] : [])))];
  if (!ids.length) return 0;
  await db.insert(messages).values(ids.map((driverId) => ({ driverId, senderUserId: actor.userId, fromStaff: true, body })));
  await audit({ actorUserId: actor.userId, action: 'drivers.broadcast', entity: 'driver', data: { recipients: ids.length }, ip: actor.ip });
  for (const id of ids) await publish({ topic: `driver:${id}`, type: 'message' });
  return ids.length;
}

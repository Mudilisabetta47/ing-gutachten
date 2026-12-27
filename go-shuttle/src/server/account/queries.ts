import { and, asc, desc, eq, inArray, isNull, sql } from 'drizzle-orm';
import { getDb } from '../db';
import { addresses, bookings, invoices, messages, supportTickets } from '../db/schema';

/** Guest bookings made with a verified address move into the account. */
export async function claimGuestBookings(userId: string, email: string) {
  await getDb()
    .update(bookings)
    .set({ userId })
    .where(and(isNull(bookings.userId), isNull(bookings.companyId), sql`lower(${bookings.contactEmail}) = ${email.toLowerCase()}`));
}

export const myBookings = (userId: string) => getDb().select().from(bookings).where(and(eq(bookings.userId, userId), isNull(bookings.companyId))).orderBy(desc(bookings.pickupAt)).limit(200);

export async function myInvoices(userId: string) {
  return getDb().select().from(invoices).where(and(eq(invoices.userId, userId), isNull(invoices.companyId))).orderBy(desc(invoices.issuedAt));
}

export const myAddresses = (userId: string) => getDb().select().from(addresses).where(eq(addresses.userId, userId)).orderBy(asc(addresses.label));

export async function myTickets(userId: string) {
  const db = getDb();
  const tickets = await db.select().from(supportTickets).where(eq(supportTickets.userId, userId)).orderBy(desc(supportTickets.updatedAt));
  const thread = tickets.length ? await db.select().from(messages).where(inArray(messages.ticketId, tickets.map((t) => t.id))).orderBy(asc(messages.createdAt)) : [];
  return tickets.map((t) => ({ ...t, messages: thread.filter((m) => m.ticketId === t.id) }));
}


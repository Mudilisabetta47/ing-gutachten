import { eq } from 'drizzle-orm';
import { can, companyCan } from '../auth/permissions';
import type { Actor } from '../booking/context';
import { getDb } from '../db';
import { bookings, type invoices } from '../db/schema';
import { safeEqual, sha256 } from '../security/crypto';

type Invoice = typeof invoices.$inferSelect;

/** Finance staff, the company's invoice readers, the account owner or the booking's secret link. */
export async function canViewInvoice(invoice: Invoice, actor: Actor, token?: string | null): Promise<boolean> {
  if (actor.role !== 'guest' && can(actor.role, 'ops.finance')) return true;
  if (invoice.companyId) return actor.company?.id === invoice.companyId && companyCan(actor.company.role, 'invoices.view');
  if (actor.userId && invoice.userId === actor.userId) return true;
  if (token && invoice.bookingId) {
    const [booking] = await getDb().select().from(bookings).where(eq(bookings.id, invoice.bookingId));
    return Boolean(booking && safeEqual(sha256(token), booking.accessTokenHash));
  }
  return false;
}

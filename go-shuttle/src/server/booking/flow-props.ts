import 'server-only';
import { and, asc, eq } from 'drizzle-orm';
import type { BookingFlowProps } from '@/components/booking/booking-flow';
import { currentSession } from '../auth/current';
import { needsSecondFactor } from '../auth/session';
import { fleetForLocale } from '../content/fleet';
import { getActiveExtras, getPricingSettings } from '../content/queries';
import { getDb } from '../db';
import { companies, costCenters, passengers } from '../db/schema';
import { stripeConfigured } from '../env';

/** Everything the booking flow needs, scoped to the signed-in customer and company. */
export async function bookingFlowProps(locale: 'de' | 'en', forCompanyId?: string): Promise<BookingFlowProps> {
  let session = await currentSession();
  if (session && needsSecondFactor(session)) session = null;
  const user = session && (session.user.role === 'customer' || session.user.role === 'business') ? session.user : null;
  // Staff booking for a company see that company's data.
  const staff = session && (session.user.role === 'admin' || session.user.role === 'dispatcher');
  const membership = staff && forCompanyId ? { id: forCompanyId, role: 'owner' as const, costCenterId: null } : user?.company?.status === 'active' ? user.company : null;
  const [classes, extras, settings] = await Promise.all([fleetForLocale(locale), getActiveExtras(), getPricingSettings()]);

  let company: BookingFlowProps['company'] = null;
  if (membership) {
    const db = getDb();
    const [[row], centers, people] = await Promise.all([
      db.select().from(companies).where(eq(companies.id, membership.id)),
      db.select().from(costCenters).where(and(eq(costCenters.companyId, membership.id), eq(costCenters.active, true))).orderBy(asc(costCenters.code)),
      db.select().from(passengers).where(eq(passengers.companyId, membership.id)).orderBy(asc(passengers.lastName)),
    ]);
    company = {
      name: row!.name,
      invoiceEnabled: row!.invoiceEnabled,
      costCenters: centers.map((c) => ({ id: c.id, label: `${c.code} · ${c.name}` })),
      defaultCostCenterId: membership.costCenterId,
      // Travellers only book for themselves; the directory is not shown to them.
      passengers: membership.role === 'traveller' ? [] : people.map((p) => ({ id: p.id, name: `${p.firstName} ${p.lastName}`, phone: p.phone ?? '' })),
    };
  }

  return {
    classes,
    extras: extras.map((e) => ({ code: e.code, name: e.name[locale], priceCents: e.priceCents, maxQuantity: e.maxQuantity })),
    paymentOnline: stripeConfigured(),
    freeCancellationHours: settings.freeCancellationHours,
    mapStyleUrl: process.env.MAP_STYLE_URL || null,
    user: user ? { name: `${user.firstName} ${user.lastName}`.trim(), email: user.email, phone: user.phone ?? '' } : null,
    company,
  };
}


import { and, eq, gte, inArray, lt, ne, sql } from 'drizzle-orm';
import { addDays, berlinDayStart, berlinParts } from '@/shared/time';
import { getDb } from '../db';
import { bookings, damageReports, documents, drivers, invoices, rides, shifts, supportTickets, users, vehicles } from '../db/schema';
import { LIVE_STATUSES } from '../tracking';

const count = sql<number>`count(*)::int`;

export async function dashboard(now = new Date()) {
  const db = getDb();
  const today = berlinParts(now).isoDate;
  const from = berlinDayStart(today);
  const to = berlinDayStart(addDays(today, 1));
  const monthStart = berlinDayStart(`${today.slice(0, 7)}-01`);
  const notCancelled = ne(rides.status, 'cancelled');

  const [todayRides, upcoming, openRequests, running, onShift, activeDrivers, activeVehicles, busyVehicles, revenue, openPayments, unassigned, delayed, tickets, damages] = await Promise.all([
    db.select({ c: count }).from(rides).where(and(gte(rides.pickupAt, from), lt(rides.pickupAt, to), notCancelled)),
    db.select({ c: count }).from(rides).where(and(gte(rides.pickupAt, to), notCancelled)),
    db.select({ c: count }).from(bookings).where(inArray(bookings.status, ['quote_requested'])),
    db.select({ c: count }).from(rides).where(inArray(rides.status, LIVE_STATUSES)),
    db.select({ driverId: shifts.driverId }).from(shifts).where(and(sql`${shifts.startsAt} <= ${now}`, sql`${shifts.endsAt} >= ${now}`)),
    db.select({ id: drivers.id }).from(drivers).where(eq(drivers.status, 'active')),
    db.select({ c: count }).from(vehicles).where(eq(vehicles.status, 'active')),
    db.select({ vehicleId: rides.vehicleId }).from(rides).where(inArray(rides.status, LIVE_STATUSES)),
    db.select({ day: sql<number>`coalesce(sum(${bookings.grossCents}) filter (where ${bookings.pickupAt} >= ${from} and ${bookings.pickupAt} < ${to}), 0)::int`, month: sql<number>`coalesce(sum(${bookings.grossCents}), 0)::int` }).from(bookings).where(and(gte(bookings.pickupAt, monthStart), inArray(bookings.status, ['confirmed', 'completed']))),
    db.select({ c: count, sum: sql<number>`coalesce(sum(${bookings.grossCents}), 0)::int` }).from(bookings).where(eq(bookings.status, 'pending_payment')),
    db.select({ c: count }).from(rides).where(and(eq(rides.status, 'unassigned'), gte(rides.pickupAt, from), lt(rides.pickupAt, berlinDayStart(addDays(today, 3))))),
    db.select({ c: count }).from(rides).where(and(inArray(rides.status, ['assigned', 'accepted', 'en_route']), sql`${rides.delayMinutes} >= 10`)),
    db.select({ c: count }).from(supportTickets).where(eq(supportTickets.status, 'open')),
    db.select({ c: count }).from(damageReports).where(ne(damageReports.status, 'resolved')),
  ]);
  const [openInvoices] = await db.select({ c: count, sum: sql<number>`coalesce(sum(${invoices.grossCents}), 0)::int` }).from(invoices).where(eq(invoices.status, 'issued'));
  const [cancellations] = await db.select({ c: count }).from(bookings).where(and(sql`${bookings.cancellationRequestedAt} is not null`, inArray(bookings.status, ['confirmed'])));

  const busyDrivers = new Set((await db.select({ driverId: rides.driverId }).from(rides).where(inArray(rides.status, LIVE_STATUSES))).map((r) => r.driverId));
  const availableDrivers = [...new Set(onShift.map((s) => s.driverId))].filter((id) => activeDrivers.some((d) => d.id === id) && !busyDrivers.has(id)).length;

  return {
    todayRides: todayRides[0]!.c,
    upcomingRides: upcoming[0]!.c,
    openRequests: openRequests[0]!.c,
    runningRides: running[0]!.c,
    availableDrivers,
    availableVehicles: activeVehicles[0]!.c - new Set(busyVehicles.map((v) => v.vehicleId).filter(Boolean)).size,
    revenueTodayCents: revenue[0]!.day,
    revenueMonthCents: revenue[0]!.month,
    openPaymentCount: openPayments[0]!.c + openInvoices!.c,
    openPaymentCents: openPayments[0]!.sum + openInvoices!.sum,
    warnings: {
      unassigned: unassigned[0]!.c,
      delayed: delayed[0]!.c,
      tickets: tickets[0]!.c,
      damages: damages[0]!.c,
      cancellations: cancellations!.c,
    },
  };
}

/** Documents and dates that expire within `days` – for the dashboard and reminders. */
export async function expiringItems(days = 30, now = new Date()) {
  const db = getDb();
  const today = berlinParts(now).isoDate;
  const limit = addDays(today, days);
  const items: { entity: 'driver' | 'vehicle'; id: string; label: string; what: string; date: string }[] = [];
  const driverRows = await db.select({ d: drivers, first: users.firstName, last: users.lastName }).from(drivers).innerJoin(users, eq(users.id, drivers.userId)).where(ne(drivers.status, 'inactive'));
  for (const { d, first, last } of driverRows) {
    for (const [what, date] of [['license', d.licenseValidUntil], ['passenger_permit', d.passengerPermitValidUntil], ['medical_check', d.medicalCheckValidUntil]] as const) {
      if (date && date <= limit) items.push({ entity: 'driver', id: d.id, label: `${first} ${last}`, what, date });
    }
  }
  for (const v of await db.select().from(vehicles).where(ne(vehicles.status, 'inactive'))) {
    for (const [what, date] of [['insurance', v.insuranceValidUntil], ['inspection', v.inspectionValidUntil], ['service', v.nextServiceAt]] as const) {
      if (date && date <= limit) items.push({ entity: 'vehicle', id: v.id, label: v.plate, what, date });
    }
  }
  const docs = await db.select().from(documents).where(and(sql`${documents.validUntil} is not null`, sql`${documents.validUntil} <= ${limit}`, inArray(documents.ownerType, ['driver', 'vehicle'])));
  for (const doc of docs) items.push({ entity: doc.ownerType as 'driver' | 'vehicle', id: doc.ownerId, label: doc.filename, what: doc.kind, date: doc.validUntil! });
  return items.sort((a, b) => a.date.localeCompare(b.date));
}

/** Monthly ride statistics for a business customer. */
export async function companyStatistics(companyId: string, months = 6, now = new Date()) {
  const db = getDb();
  const current = berlinParts(now).isoDate.slice(0, 7);
  let start = `${current}-01`;
  for (let i = 1; i < months; i++) start = `${addDays(start, -1).slice(0, 7)}-01`;
  const rows = await db.execute<{ month: string; cost_center: string | null; rides: number; gross: number; distance: number }>(sql`
    select to_char(b.pickup_at at time zone 'Europe/Berlin', 'YYYY-MM') as month, c.code as cost_center,
           count(*)::int as rides, coalesce(sum(b.gross_cents),0)::int as gross, coalesce(sum(b.distance_m),0)::float8 as distance
    from bookings b left join cost_centers c on c.id = b.cost_center_id
    where b.company_id = ${companyId} and b.status in ('confirmed','completed') and b.pickup_at >= ${berlinDayStart(start)}
    group by 1, 2 order by 1`);
  const byMonth = new Map<string, { rides: number; grossCents: number; distanceM: number }>();
  let month = start.slice(0, 7);
  for (let i = 0; i < months; i++) {
    byMonth.set(month, { rides: 0, grossCents: 0, distanceM: 0 });
    month = addDays(`${month}-28`, 7).slice(0, 7);
  }
  const byCenter = new Map<string, { rides: number; grossCents: number }>();
  for (const r of rows.rows) {
    const m = byMonth.get(r.month);
    if (m) {
      m.rides += r.rides;
      m.grossCents += r.gross;
      m.distanceM += r.distance;
    }
    const key = r.cost_center ?? '—';
    const c = byCenter.get(key) ?? { rides: 0, grossCents: 0 };
    byCenter.set(key, { rides: c.rides + r.rides, grossCents: c.grossCents + r.gross });
  }
  return { months: [...byMonth].map(([m, v]) => ({ month: m, ...v })), costCenters: [...byCenter].map(([code, v]) => ({ code, ...v })).sort((a, b) => b.grossCents - a.grossCents) };
}


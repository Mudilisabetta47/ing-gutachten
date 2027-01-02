/** Everything the control room sees on one screen, loaded in one pass. */
import { and, asc, desc, eq, gte, inArray, lt, ne, or, sql } from 'drizzle-orm';
import { addDays, berlinDayStart, berlinParts } from '@/shared/time';
import { getPricingSettings } from '../content/queries';
import { getDb } from '../db';
import { bookings, changeRequests, companies, damageReports, drivers, positions, priceAdjustments, rides, shifts, supportTickets, users, vehicleClasses, vehicles } from '../db/schema';
import { expiringItems } from '../reporting/stats';
import { unreadFromDrivers } from '../support/service';
import { LIVE_STATUSES } from '../tracking';

const ACTIVE = ['unassigned', 'assigned', 'accepted', 'en_route', 'arrived', 'passenger_on_board', 'in_progress', 'destination_reached'] as const;
const HOUR = 3_600_000;

export type ConsoleAlert = {
  id: string;
  severity: 'critical' | 'warn' | 'info';
  kind: 'unassigned' | 'delayed' | 'overdue' | 'conflict' | 'change' | 'cancellation' | 'charges' | 'request' | 'damage' | 'expiring' | 'ticket';
  reference?: string;
  name?: string;
  minutes?: number;
  count?: number;
  rideId?: string;
  bookingId?: string;
};

/** Long polylines are thinned so the console stays light. */
function thin(points: [number, number][] | undefined, max = 60): [number, number][] {
  if (!points || points.length <= max) return points ?? [];
  const step = (points.length - 1) / (max - 1);
  return Array.from({ length: max }, (_, i) => points[Math.round(i * step)]!);
}

export async function consoleData(now = new Date()) {
  const db = getDb();
  const from = new Date(now.getTime() - 3 * HOUR);
  const to = new Date(now.getTime() + 36 * HOUR);

  const rows = await db
    .select({ ride: rides, booking: bookings, vehicleClass: vehicleClasses.name, company: companies.name, driverFirst: users.firstName, driverLast: users.lastName, plate: vehicles.plate, model: vehicles.model })
    .from(rides)
    .innerJoin(bookings, eq(bookings.id, rides.bookingId))
    .innerJoin(vehicleClasses, eq(vehicleClasses.id, bookings.vehicleClassId))
    .leftJoin(companies, eq(companies.id, bookings.companyId))
    .leftJoin(drivers, eq(drivers.id, rides.driverId))
    .leftJoin(users, eq(users.id, drivers.userId))
    .leftJoin(vehicles, eq(vehicles.id, rides.vehicleId))
    .where(and(ne(rides.status, 'cancelled'), or(and(gte(rides.pickupAt, from), lt(rides.pickupAt, to)), inArray(rides.status, LIVE_STATUSES))))
    .orderBy(asc(rides.pickupAt));

  const liveIds = rows.filter((r) => LIVE_STATUSES.includes(r.ride.status)).map((r) => r.ride.id);
  const latest = new Map<string, typeof positions.$inferSelect>();
  if (liveIds.length) {
    const found = await db
      .selectDistinctOn([positions.rideId])
      .from(positions)
      .where(inArray(positions.rideId, liveIds))
      .orderBy(positions.rideId, desc(positions.recordedAt));
    for (const p of found) latest.set(p.rideId, p);
  }

  const orders = rows.map(({ ride, booking, vehicleClass, company, driverFirst, driverLast, plate, model }) => {
    const overdue = ['unassigned', 'assigned', 'accepted'].includes(ride.status) && ride.pickupAt < now ? Math.round((now.getTime() - ride.pickupAt.getTime()) / 60_000) : 0;
    const p = latest.get(ride.id);
    return {
      id: ride.id,
      bookingId: booking.id,
      reference: booking.reference + (ride.leg === 2 ? '/2' : '') + (ride.unit > 1 ? ` · V${ride.unit}` : ''),
      status: ride.status,
      pickupAt: ride.pickupAt.toISOString(),
      endsAt: ride.expectedEndAt.toISOString(),
      from: ride.pickup.address,
      to: ride.dropoff?.address ?? `${booking.durationHours ?? ''} h`,
      fromPoint: { lat: ride.pickup.lat, lng: ride.pickup.lng },
      toPoint: ride.dropoff ? { lat: ride.dropoff.lat, lng: ride.dropoff.lng } : null,
      geometry: thin(ride.leg === 1 ? booking.route?.geometry : undefined),
      passenger: booking.passengerName ?? booking.contactName,
      phone: booking.passengerPhone || booking.contactPhone,
      company,
      vehicleClass: vehicleClass.de,
      passengers: booking.passengerCount,
      luggage: booking.luggageCount,
      flightNumber: booking.flightNumber,
      driverId: ride.driverId,
      driver: driverFirst ? `${driverFirst} ${driverLast}` : null,
      vehicleId: ride.vehicleId,
      vehicle: plate ? `${plate} · ${model}` : null,
      delayMinutes: Math.max(ride.delayMinutes, overdue),
      etaAt: ride.etaAt?.toISOString() ?? null,
      position: p ? { lat: p.lat, lng: p.lng, heading: p.heading, recordedAt: p.recordedAt.toISOString() } : null,
    };
  });

  const [driverRows, shiftRows, vehicleRows, unread] = await Promise.all([
    db.select({ id: drivers.id, status: drivers.status, first: users.firstName, last: users.lastName, phone: users.phone }).from(drivers).innerJoin(users, eq(users.id, drivers.userId)).where(ne(drivers.status, 'inactive')).orderBy(asc(users.lastName)),
    db.select().from(shifts).where(and(lt(shifts.startsAt, new Date(now.getTime() + 12 * HOUR)), gte(shifts.endsAt, now))),
    db.select({ id: vehicles.id, plate: vehicles.plate, model: vehicles.model, status: vehicles.status }).from(vehicles).where(ne(vehicles.status, 'inactive')).orderBy(asc(vehicles.plate)),
    unreadFromDrivers(),
  ]);
  const crew = driverRows.map((d) => {
    const shift = shiftRows.find((s) => s.driverId === d.id && s.startsAt <= now);
    const driving = orders.some((o) => o.driverId === d.id && LIVE_STATUSES.includes(o.status));
    return {
      id: d.id,
      name: `${d.first} ${d.last}`,
      phone: d.phone,
      state: driving ? ('driving' as const) : d.status === 'active' && shift ? ('available' as const) : ('off' as const),
      shiftEndsAt: shift?.endsAt.toISOString() ?? null,
      unread: unread.filter((u) => u.driverId === d.id).length,
    };
  });
  const fleet = vehicleRows.map((v) => ({ ...v, inUse: orders.some((o) => o.vehicleId === v.id && LIVE_STATUSES.includes(o.status)) }));

  /* ── Alerts ── */
  const alerts: ConsoleAlert[] = [];
  for (const o of orders) {
    const minutes = Math.round((new Date(o.pickupAt).getTime() - now.getTime()) / 60_000);
    if (o.status === 'unassigned' && minutes < 24 * 60) {
      alerts.push({ id: `u-${o.id}`, severity: minutes < 120 ? 'critical' : 'warn', kind: 'unassigned', reference: o.reference, minutes, rideId: o.id, bookingId: o.bookingId });
    } else if (['assigned', 'accepted'].includes(o.status) && minutes < -5) {
      alerts.push({ id: `o-${o.id}`, severity: 'critical', kind: 'overdue', reference: o.reference, minutes: -minutes, name: o.driver ?? undefined, rideId: o.id, bookingId: o.bookingId });
    } else if (o.delayMinutes >= 10 && ACTIVE.includes(o.status as (typeof ACTIVE)[number])) {
      alerts.push({ id: `d-${o.id}`, severity: o.delayMinutes >= 20 ? 'critical' : 'warn', kind: 'delayed', reference: o.reference, minutes: o.delayMinutes, rideId: o.id, bookingId: o.bookingId });
    }
  }
  // Double use of a driver or vehicle, e.g. after a ride was moved.
  const open = orders.filter((o) => o.status !== 'completed');
  for (let i = 0; i < open.length; i++) {
    for (let j = i + 1; j < open.length; j++) {
      const a = open[i]!;
      const b = open[j]!;
      if (b.pickupAt >= a.endsAt) continue;
      const who = a.driverId && a.driverId === b.driverId ? a.driver : a.vehicleId && a.vehicleId === b.vehicleId ? a.vehicle : null;
      if (who) alerts.push({ id: `c-${a.id}-${b.id}`, severity: 'critical', kind: 'conflict', reference: `${a.reference} / ${b.reference}`, name: who, rideId: b.id, bookingId: b.bookingId });
    }
  }

  const today = berlinParts(now).isoDate;
  const [changes, cancellations, charges, requests, damages, tickets, expiring] = await Promise.all([
    db.select({ id: changeRequests.id, bookingId: bookings.id, reference: bookings.reference }).from(changeRequests).innerJoin(bookings, eq(bookings.id, changeRequests.bookingId)).where(eq(changeRequests.status, 'open')),
    db.select({ id: bookings.id, reference: bookings.reference }).from(bookings).where(and(sql`${bookings.cancellationRequestedAt} is not null`, eq(bookings.status, 'confirmed'))),
    db.select({ c: sql<number>`count(*)::int` }).from(priceAdjustments).where(eq(priceAdjustments.status, 'pending')),
    db.select({ id: bookings.id, reference: bookings.reference }).from(bookings).where(eq(bookings.status, 'quote_requested')).orderBy(asc(bookings.pickupAt)),
    db.select({ id: damageReports.id, plate: vehicles.plate }).from(damageReports).innerJoin(vehicles, eq(vehicles.id, damageReports.vehicleId)).where(and(ne(damageReports.status, 'resolved'), eq(damageReports.severity, 'not_drivable'))),
    db.select({ c: sql<number>`count(*)::int` }).from(supportTickets).where(eq(supportTickets.status, 'open')),
    expiringItems(7, now),
  ]);
  for (const c of changes) alerts.push({ id: `ch-${c.id}`, severity: 'warn', kind: 'change', reference: c.reference, bookingId: c.bookingId });
  for (const c of cancellations) alerts.push({ id: `ca-${c.id}`, severity: 'warn', kind: 'cancellation', reference: c.reference, bookingId: c.id });
  if (charges[0]!.c) alerts.push({ id: 'charges', severity: 'info', kind: 'charges', count: charges[0]!.c });
  for (const r of requests.slice(0, 5)) alerts.push({ id: `q-${r.id}`, severity: 'info', kind: 'request', reference: r.reference, bookingId: r.id });
  for (const d of damages) alerts.push({ id: `dm-${d.id}`, severity: 'warn', kind: 'damage', name: d.plate });
  for (const e of expiring.filter((x) => x.date < addDays(today, 7)).slice(0, 5)) alerts.push({ id: `e-${e.entity}-${e.id}-${e.what}`, severity: e.date <= today ? 'critical' : 'info', kind: 'expiring', name: `${e.label}` });
  if (tickets[0]!.c) alerts.push({ id: 'tickets', severity: 'info', kind: 'ticket', count: tickets[0]!.c });
  const weight = { critical: 0, warn: 1, info: 2 };
  alerts.sort((a, b) => weight[a.severity] - weight[b.severity]);

  const settings = await getPricingSettings();
  const dayEnd = berlinDayStart(addDays(today, 1));
  return {
    now: now.toISOString(),
    base: { lat: settings.baseLat, lng: settings.baseLng, label: settings.baseLabel },
    orders,
    drivers: crew,
    vehicles: fleet,
    alerts,
    counters: {
      today: orders.filter((o) => new Date(o.pickupAt) < dayEnd && new Date(o.pickupAt) >= berlinDayStart(today)).length,
      unassigned: orders.filter((o) => o.status === 'unassigned').length,
      running: orders.filter((o) => LIVE_STATUSES.includes(o.status)).length,
      delayed: orders.filter((o) => o.delayMinutes >= 10 && o.status !== 'completed').length,
      requests: requests.length + changes.length,
    },
  };
}

export type ConsoleData = Awaited<ReturnType<typeof consoleData>>;
export type ConsoleOrder = ConsoleData['orders'][number];

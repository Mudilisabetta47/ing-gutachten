import { eq } from 'drizzle-orm';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { closeDb, getDb } from '@/server/db';
import { bookings, drivers, notifications, positions, rides, shifts, vehicles } from '@/server/db/schema';
import { detectConflicts, deadheadKm, type RideSlot } from '@/server/dispatch/conflicts';
import { assignRide, checkAssignment, suggestAssignments } from '@/server/dispatch/service';
import { createResource, updateResource } from '@/server/resources/service';
import { advanceRide, driverRide, recordPositions } from '@/server/rides/service';
import { linkWindow, trackRide, trackingToken } from '@/server/tracking';
import { processOutbox } from '@/server/notifications/dispatch';
import { toCsv } from '@/server/reporting/export';
import { getFile } from '@/server/storage';
import { listDocuments, uploadDocument } from '@/server/documents/service';
import { actorFor, book, resetDatabase, weekday } from './helpers';
import { guest } from '@/server/booking/context';

beforeEach(resetDatabase);
afterAll(closeDb);

const hbf = { lat: 53.0831, lng: 8.8138 };
const hamburg = { lat: 53.5528, lng: 10.0067 };
const slot = (id: string, start: string, minutes: number, pickup = hbf, dropoff = hbf): RideSlot => ({ id, pickupAt: new Date(start), expectedEndAt: new Date(Date.parse(start) + minutes * 60_000), pickup, dropoff });

/** A confirmed company booking has a ride ready for dispatch. */
async function confirmedRide(time = '10:00', offset = 7) {
  const { actor } = await actorFor('firma@test.go-shuttle.invalid');
  const { booking } = await book(actor, { pickupAt: weekday(time, offset) }, { customerType: 'business', paymentMethod: 'invoice' });
  const [ride] = await getDb().select().from(rides).where(eq(rides.bookingId, booking.id));
  return { booking, ride: ride! };
}

async function crew() {
  const { actor: staff } = await actorFor('dispo@test.go-shuttle.invalid');
  const { actor: driverActor, user } = await actorFor('fahrer@test.go-shuttle.invalid');
  const [driver] = await getDb().select().from(drivers).where(eq(drivers.userId, user.id));
  const [vehicle] = await getDb().select().from(vehicles).where(eq(vehicles.plate, 'TEST-GS 101'));
  return { staff, driverActor, driver: driver!, vehicle: vehicle! };
}

describe('conflict detection', () => {
  const ride = { ...slot('new', '2027-03-10T10:00:00Z', 60), passengers: 2, luggage: 2, vehicleClassRank: 2 };
  const driver = (others: RideSlot[]) => ({ id: 'd', status: 'active', otherRides: others, shifts: [{ startsAt: new Date('2027-03-10T05:00:00Z'), endsAt: new Date('2027-03-10T18:00:00Z') }] });

  it('blocks overlaps and warns when the transfer drive does not fit', () => {
    expect(detectConflicts({ ride, driver: driver([slot('a', '2027-03-10T10:30:00Z', 60)]), vehicle: null }).map((f) => f.code)).toContain('driver_overlap');
    // Ends in Hamburg 30 minutes before a Bremen pickup.
    expect(detectConflicts({ ride, driver: driver([slot('b', '2027-03-10T08:00:00Z', 90, hbf, hamburg)]), vehicle: null }).map((f) => f.code)).toContain('driver_transfer_time');
    expect(detectConflicts({ ride, driver: driver([slot('c', '2027-03-10T07:00:00Z', 60)]), vehicle: null })).toEqual([]);
  });

  it('checks capacity, class, status and shift coverage', () => {
    const vehicle = { id: 'v', status: 'maintenance', seats: 1, luggage: 1, classRank: 1, otherRides: [] };
    expect(detectConflicts({ ride, driver: { ...driver([]), status: 'on_leave', shifts: [] }, vehicle }).map((f) => f.code).sort()).toEqual(['driver_unavailable', 'lower_class', 'not_enough_luggage', 'not_enough_seats', 'outside_shift', 'vehicle_unavailable']);
  });

  it('measures empty running from the previous drop-off', () => {
    expect(deadheadKm(ride, [slot('p', '2027-03-10T07:00:00Z', 60, hbf, hamburg)], hbf)).toBeGreaterThan(100);
    expect(deadheadKm(ride, [], hbf)).toBeLessThan(1);
  });
});

describe('dispatch', () => {
  it('assigns, informs the customer and refuses double bookings', async () => {
    const { staff, driver, vehicle } = await crew();
    const first = await confirmedRide('10:00');
    const second = await confirmedRide('10:15');
    const result = await assignRide(first.ride.id, { driverId: driver.id, vehicleId: vehicle.id, acknowledge: true }, staff);
    expect(result.ride.status).toBe('assigned');
    const templates = (await getDb().select().from(notifications)).map((n) => n.template);
    expect(templates).toContain('driver_assigned');

    const conflicts = await checkAssignment(second.ride.id, driver.id, vehicle.id);
    expect(conflicts.map((f) => f.code)).toEqual(expect.arrayContaining(['driver_overlap', 'vehicle_overlap']));
    await expect(assignRide(second.ride.id, { driverId: driver.id, vehicleId: vehicle.id, acknowledge: true }, staff)).rejects.toMatchObject({ code: 'assignment_conflict' });
    const suggestions = await suggestAssignments(second.ride.id);
    expect(suggestions.length).toBeGreaterThan(0);
    expect(suggestions.every((s) => s.driverId !== driver.id && s.vehicleId !== vehicle.id)).toBe(true);
  });

  it('never double-books under concurrent assignment', async () => {
    const { staff, driver, vehicle } = await crew();
    const first = await confirmedRide('10:00');
    const second = await confirmedRide('10:15');
    const outcomes = await Promise.allSettled([first, second].map((r) => assignRide(r.ride.id, { driverId: driver.id, vehicleId: vehicle.id, acknowledge: true }, staff)));
    expect(outcomes.filter((o) => o.status === 'fulfilled')).toHaveLength(1);
  });

  it('blocks expired documents through the compliance rules', async () => {
    const { driver, vehicle } = await crew();
    const { ride } = await confirmedRide();
    await getDb().update(drivers).set({ passengerPermitValidUntil: '2020-01-01' }).where(eq(drivers.id, driver.id));
    await getDb().update(vehicles).set({ inspectionValidUntil: null }).where(eq(vehicles.id, vehicle.id));
    const findings = await checkAssignment(ride.id, driver.id, vehicle.id);
    expect(findings.filter((f) => f.severity === 'block').map((f) => f.code)).toEqual(expect.arrayContaining(['compliance_driver', 'compliance_vehicle']));
  });
});

describe('driver and tracking permissions', () => {
  it('enforces the status order, odometer and ride ownership', async () => {
    const { staff, driver, driverActor, vehicle } = await crew();
    const { ride } = await confirmedRide();
    await expect(driverRide(ride.id, driver.id)).rejects.toMatchObject({ status: 404 });
    await assignRide(ride.id, { driverId: driver.id, vehicleId: vehicle.id, acknowledge: true }, staff);
    await expect(advanceRide(ride.id, driver.id, { to: 'arrived' }, driverActor)).rejects.toMatchObject({ code: 'invalid_transition' });
    await advanceRide(ride.id, driver.id, { to: 'accepted' }, driverActor);
    // Location is rejected while the ride is not live.
    await expect(recordPositions(ride.id, driver.id, [{ lat: 53, lng: 8.8 }])).rejects.toMatchObject({ code: 'tracking_inactive' });
    await advanceRide(ride.id, driver.id, { to: 'en_route' }, driverActor);
    await recordPositions(ride.id, driver.id, [{ lat: 53.2, lng: 8.6 }, { lat: 53.1, lng: 8.7, recordedAt: '2001-01-01T00:00:00Z' }]);
    expect(await getDb().select().from(positions)).toHaveLength(1);
    await advanceRide(ride.id, driver.id, { to: 'arrived' }, driverActor);
    await expect(advanceRide(ride.id, driver.id, { to: 'passenger_on_board' }, driverActor)).rejects.toMatchObject({ code: 'odometer_required' });
  });

  it('discloses only the permitted ride data, only inside the time window', async () => {
    const { staff, driver, driverActor, vehicle } = await crew();
    const { ride, booking } = await confirmedRide();
    const assigned = (await assignRide(ride.id, { driverId: driver.id, vehicleId: vehicle.id, acknowledge: true }, staff)).ride;
    const token = trackingToken(assigned);
    const inside = new Date(assigned.pickupAt.getTime() - 3600_000);

    expect((await trackRide(token, new Date(assigned.pickupAt.getTime() - 48 * 3600_000))).state).toBe('not_yet');
    expect((await trackRide(token, new Date(linkWindow(assigned).until.getTime() + 1000))).state).toBe('expired');
    expect((await trackRide(`${assigned.id}~forged`, inside)).state).toBe('invalid');

    const view = await trackRide(token, inside);
    expect(view.state).toBe('ok');
    const json = JSON.stringify(view);
    expect(json).toContain('TEST-GS 101');
    for (const secret of [booking.contactEmail, booking.contactPhone, booking.reference, 'TEST-LICENSE', String(booking.grossCents)]) expect(json).not.toContain(secret);
    expect(view.state === 'ok' && view.ride.position).toBeNull();

    await advanceRide(ride.id, driver.id, { to: 'accepted' }, driverActor);
    await advanceRide(ride.id, driver.id, { to: 'en_route' }, driverActor);
    await recordPositions(ride.id, driver.id, [{ lat: 53.2, lng: 8.6 }]);
    const live = await trackRide(token, new Date());
    // Outside the window relative to "now" (the ride is a week ahead) nothing leaks.
    expect(live.state).toBe('not_yet');
    const liveInside = await trackRide(token, inside);
    expect(liveInside.state === 'ok' && liveInside.ride.position?.lat).toBe(53.2);

    // Rotating the nonce revokes links that were sent out.
    await getDb().update(rides).set({ trackingNonce: 'revoked' }).where(eq(rides.id, ride.id));
    expect((await trackRide(token, inside)).state).toBe('invalid');
  });
});

describe('administration and documents', () => {
  it('applies field validation and role permissions', async () => {
    const { actor: admin } = await actorFor('admin@test.go-shuttle.invalid');
    const { staff } = await crew();
    await expect(createResource('discountCodes', { code: 'A', kind: 'percent', value: 5, minGrossCents: 0 }, staff)).rejects.toMatchObject({ status: 403 });
    const { id } = await createResource('discountCodes', { code: 'SOMMER', kind: 'percent', value: 5, minGrossCents: 0 }, admin);
    await expect(createResource('discountCodes', { code: 'SOMMER', kind: 'percent', value: 5, minGrossCents: 0 }, admin)).rejects.toMatchObject({ code: 'duplicate' });
    await expect(updateResource('discountCodes', id, { value: -1 }, admin)).rejects.toBeTruthy();
    await expect(updateResource('staff', admin.userId!, { active: false }, admin)).rejects.toMatchObject({ code: 'last_owner' });
    await expect(createResource('shifts', { driverId: (await crew()).driver.id, startsAt: '2027-03-10T10:00', endsAt: '2027-03-10T09:00' }, admin)).rejects.toMatchObject({ code: 'invalid_period' });
    expect((await getDb().select().from(shifts)).length).toBeGreaterThan(0);
  });

  it('stores documents encrypted and rejects disguised files', async () => {
    const { staff, vehicle } = await crew();
    const file = (content: string, name: string) => new File([content], name, { type: 'application/pdf' });
    await expect(uploadDocument({ ownerType: 'vehicle', ownerId: vehicle.id, kind: 'insurance', validUntil: null, file: file('<script>', 'a.pdf') }, staff)).rejects.toMatchObject({ code: 'file_type' });
    const doc = await uploadDocument({ ownerType: 'vehicle', ownerId: vehicle.id, kind: 'insurance', validUntil: '2030-01-01', file: file('%PDF-1.7 policy 4711', 'police.pdf') }, staff);
    expect((await getFile(doc.storageKey)).toString()).toContain('policy 4711');
    const { readFile } = await import('node:fs/promises');
    expect((await readFile(`.data/test-storage/${doc.storageKey}`)).toString()).not.toContain('policy 4711');
    expect(await listDocuments('vehicle', vehicle.id)).toHaveLength(1);
  });
});

describe('outbox and exports', () => {
  it('delivers each notification once', async () => {
    await book(guest());
    const sent = await processOutbox(50);
    expect(sent).toBeGreaterThan(0);
    expect(await processOutbox(50)).toBe(0);
    const rows = await getDb().select().from(notifications);
    expect(rows.every((r) => r.status === 'sent' || r.status === 'skipped')).toBe(true);
    expect(await getDb().select().from(bookings)).toHaveLength(1);
  });

  it('neutralises spreadsheet formulas in CSV exports', () => {
    expect(toCsv(['a'], [['=HYPERLINK("x")']])).toContain(`"'=HYPERLINK(""x"")"`);
    expect(toCsv(['a'], [[-5]])).toContain('-5');
  });
});

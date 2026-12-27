/**
 * Pure conflict detection for a proposed assignment. Time between two rides
 * includes the empty drive from one drop-off to the next pickup.
 */
import { estimateDriveMinutes, estimateRoadKm, type LatLng } from '../geo';
import type { Finding } from '../compliance';

export type RideSlot = { id: string; pickupAt: Date; expectedEndAt: Date; pickup: LatLng; dropoff: LatLng | null; reference?: string };

export type Candidate = {
  ride: RideSlot & { passengers: number; luggage: number; vehicleClassRank: number };
  driver: { id: string; status: string; otherRides: RideSlot[]; shifts: { startsAt: Date; endsAt: Date }[] } | null;
  vehicle: { id: string; status: string; seats: number; luggage: number; classRank: number; otherRides: RideSlot[] } | null;
  bufferMinutes?: number;
};

const transferMinutes = (from: RideSlot, to: RideSlot, buffer: number) => estimateDriveMinutes(estimateRoadKm(from.dropoff ?? from.pickup, to.pickup)) + buffer;

/** Returns the rides that cannot be reached in time before or after `ride`. */
function clashes(ride: RideSlot, others: RideSlot[], buffer: number) {
  return others
    .filter((o) => o.id !== ride.id)
    .flatMap((o) => {
      const [first, second] = o.pickupAt <= ride.pickupAt ? [o, ride] : [ride, o];
      if (second.pickupAt < first.expectedEndAt) return [{ other: o, overlap: true }];
      const gap = (second.pickupAt.getTime() - first.expectedEndAt.getTime()) / 60_000;
      return gap < transferMinutes(first, second, buffer) ? [{ other: o, overlap: false }] : [];
    });
}

export function detectConflicts({ ride, driver, vehicle, bufferMinutes = 10 }: Candidate): Finding[] {
  const findings: Finding[] = [];
  if (driver) {
    if (driver.status !== 'active') findings.push({ code: 'driver_unavailable', severity: 'block' });
    for (const c of clashes(ride, driver.otherRides, bufferMinutes)) {
      findings.push({ code: c.overlap ? 'driver_overlap' : 'driver_transfer_time', severity: c.overlap ? 'block' : 'warn', detail: c.other.reference });
    }
    const covered = driver.shifts.some((s) => s.startsAt <= ride.pickupAt && s.endsAt >= ride.expectedEndAt);
    if (!covered) findings.push({ code: 'outside_shift', severity: 'warn' });
  }
  if (vehicle) {
    if (vehicle.status !== 'active') findings.push({ code: 'vehicle_unavailable', severity: 'block' });
    if (vehicle.seats < ride.passengers) findings.push({ code: 'not_enough_seats', severity: 'block' });
    if (vehicle.luggage < ride.luggage) findings.push({ code: 'not_enough_luggage', severity: 'warn' });
    if (vehicle.classRank < ride.vehicleClassRank) findings.push({ code: 'lower_class', severity: 'warn' });
    for (const c of clashes(ride, vehicle.otherRides, bufferMinutes)) {
      findings.push({ code: c.overlap ? 'vehicle_overlap' : 'vehicle_transfer_time', severity: c.overlap ? 'block' : 'warn', detail: c.other.reference });
    }
  }
  return findings;
}

/** Empty kilometres to reach the pickup: from the previous drop-off that day, else from the base. */
export function deadheadKm(ride: RideSlot, previous: RideSlot[], base: LatLng) {
  const last = previous
    .filter((r) => r.id !== ride.id && r.expectedEndAt <= ride.pickupAt && ride.pickupAt.getTime() - r.expectedEndAt.getTime() < 8 * 3600_000)
    .sort((a, b) => b.expectedEndAt.getTime() - a.expectedEndAt.getTime())[0];
  return Math.round(estimateRoadKm(last ? (last.dropoff ?? last.pickup) : base, ride.pickup) * 10) / 10;
}

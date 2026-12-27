/** Configurable checks whether a driver or vehicle may be used for a ride. */
import { and, eq, inArray } from 'drizzle-orm';
import { getDb, type DbOrTx } from '../db';
import { airports, complianceRules, documents, type drivers, type vehicles } from '../db/schema';
import { withinRadius } from '../geo';
import { berlinParts } from '@/shared/time';

export type Finding = { code: string; severity: 'block' | 'warn'; detail?: string };
export type Rule = typeof complianceRules.$inferSelect;
type Driver = typeof drivers.$inferSelect;
type Vehicle = typeof vehicles.$inferSelect;

export type ComplianceInput = { day: string; vehicleClassId: string; airport: boolean };

const validOn = (until: string | null, day: string) => Boolean(until && until >= day);

/** A requirement like `document:insurance` needs an unexpired document of that kind. */
function satisfied(requirement: string, subject: Driver | Vehicle, day: string, docs: { kind: string; validUntil: string | null }[]): boolean {
  if (requirement.startsWith('document:')) {
    const kind = requirement.slice(9);
    return docs.some((d) => d.kind === kind && (!d.validUntil || d.validUntil >= day));
  }
  const d = subject as Partial<Driver>;
  const v = subject as Partial<Vehicle>;
  switch (requirement) {
    case 'license_valid':
      return validOn(d.licenseValidUntil ?? null, day);
    case 'passenger_permit_valid':
      return validOn(d.passengerPermitValidUntil ?? null, day);
    case 'medical_check_valid':
      return validOn(d.medicalCheckValidUntil ?? null, day);
    case 'insurance_valid':
      return validOn(v.insuranceValidUntil ?? null, day);
    case 'inspection_valid':
      return validOn(v.inspectionValidUntil ?? null, day);
    case 'service_not_due':
      return !(v.nextServiceAt && v.nextServiceAt < day) && !(v.nextServiceKm && (v.odometerKm ?? 0) >= v.nextServiceKm);
    default:
      return false; // unknown requirements fail closed
  }
}

export const REQUIREMENTS = ['license_valid', 'passenger_permit_valid', 'medical_check_valid', 'insurance_valid', 'inspection_valid', 'service_not_due'] as const;

export function evaluate(rules: Rule[], kind: 'driver' | 'vehicle', subject: Driver | Vehicle, input: ComplianceInput, docs: { kind: string; validUntil: string | null }[]): Finding[] {
  return rules
    .filter((r) => r.active && r.subject === kind && (!r.vehicleClassId || r.vehicleClassId === input.vehicleClassId) && (!r.airportOnly || input.airport))
    .filter((r) => !satisfied(r.requirement, subject, input.day, docs))
    .map((r) => ({ code: `compliance_${kind}`, severity: r.severity, detail: r.name }));
}

export async function loadComplianceData(driverIds: string[], vehicleIds: string[], db: DbOrTx = getDb()) {
  // Sequential on purpose: `db` may be a transaction bound to a single connection.
  const rules = await db.select().from(complianceRules).where(eq(complianceRules.active, true));
  const airportRows = await db.select().from(airports);
  const docs = driverIds.length || vehicleIds.length ? await db.select().from(documents).where(and(inArray(documents.ownerId, [...driverIds, ...vehicleIds]))) : [];
  return {
    rules,
    docsFor: (ownerId: string) => docs.filter((d) => d.ownerId === ownerId),
    isAirport: (point: { lat: number; lng: number } | null) => Boolean(point && airportRows.some((a) => withinRadius(point, a, a.radiusKm))),
    dayOf: (date: Date) => berlinParts(date).isoDate,
  };
}

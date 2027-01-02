/** Administrable entities: table, permission, fields and behaviour. */
import { asc, desc, inArray, sql } from 'drizzle-orm';
import type { PgColumn, PgTable } from 'drizzle-orm/pg-core';
import type { Permission } from '../auth/permissions';
import { REQUIREMENTS } from '../compliance';
import {
  airports,
  companies,
  complianceRules,
  customHolidays,
  damageReports,
  discountCodes,
  drivers,
  extras,
  fixedRoutes,
  regionalRates,
  serviceAreas,
  shifts,
  timeEntries,
  users,
  vehicleClasses,
  vehicles,
} from '../db/schema';
import type { Field } from '@/shared/resource';

export type Resource = {
  table: PgTable;
  id: PgColumn;
  read: Permission;
  write: Permission;
  orderBy: ReturnType<typeof asc>;
  fields: Field[];
  canCreate?: boolean;
  canDelete?: boolean;
  documents?: 'vehicle' | 'driver';
  /** Rows carry a photograph that can be uploaded in the admin area. */
  photo?: boolean;
  where?: ReturnType<typeof sql>;
  /** Server-side values set on every insert. */
  defaults?: Record<string, unknown>;
};

const money = (name: string, extra: Partial<Field> = {}): Field => ({ name, type: 'money', min: 0, ...extra });
const text = (name: string, extra: Partial<Field> = {}): Field => ({ name, type: 'text', ...extra });
const int = (name: string, extra: Partial<Field> = {}): Field => ({ name, type: 'int', min: 0, ...extra });
const bool = (name: string, extra: Partial<Field> = {}): Field => ({ name, type: 'boolean', ...extra });
const date = (name: string, extra: Partial<Field> = {}): Field => ({ name, type: 'date', ...extra });
const decimal = (name: string, extra: Partial<Field> = {}): Field => ({ name, type: 'decimal', ...extra });
const select = (name: string, options: readonly string[], extra: Partial<Field> = {}): Field => ({ name, type: 'select', options: [...options], required: true, ...extra });
const ref = (name: string, target: NonNullable<Field['ref']>, extra: Partial<Field> = {}): Field => ({ name, type: 'ref', ref: target, ...extra });

export const resources: Record<string, Resource> = {
  vehicles: {
    table: vehicles,
    id: vehicles.id,
    read: 'ops.fleet',
    write: 'ops.fleet',
    orderBy: asc(vehicles.plate),
    canDelete: false,
    documents: 'vehicle',
    fields: [
      text('plate', { required: true, table: true }),
      text('manufacturer', { required: true, table: true }),
      text('model', { required: true, table: true }),
      int('year', { min: 1990, max: 2100 }),
      text('color'),
      int('seats', { required: true, table: true, min: 1, max: 16 }),
      int('luggageCapacity', { required: true, max: 30 }),
      ref('vehicleClassId', 'vehicleClasses', { required: true, table: true }),
      select('status', ['active', 'maintenance', 'inactive'], { table: true }),
      int('odometerKm', { table: true }),
      date('insuranceValidUntil', { table: true }),
      date('inspectionValidUntil', { table: true }),
      date('nextServiceAt'),
      int('nextServiceKm'),
      { name: 'notes', type: 'textarea' },
    ],
  },
  drivers: {
    table: drivers,
    id: drivers.id,
    read: 'ops.drivers',
    write: 'ops.drivers',
    orderBy: asc(drivers.employeeNumber),
    canDelete: false,
    documents: 'driver',
    fields: [
      text('firstName', { required: true, table: true }),
      text('lastName', { required: true, table: true }),
      { name: 'email', type: 'email', required: true, table: true, createOnly: true },
      text('phone'),
      text('employeeNumber', { table: true }),
      select('status', ['active', 'on_leave', 'inactive'], { table: true }),
      select('employmentType', ['full_time', 'part_time', 'mini_job', 'freelance']),
      date('hireDate'),
      { name: 'birthDateEnc', type: 'secret' },
      { name: 'licenseNumberEnc', type: 'secret' },
      text('licenseClasses'),
      date('licenseValidUntil', { table: true }),
      { name: 'passengerPermitNumberEnc', type: 'secret' },
      date('passengerPermitValidUntil', { table: true }),
      date('medicalCheckValidUntil'),
      { name: 'notes', type: 'textarea' },
    ],
  },
  shifts: {
    table: shifts,
    id: shifts.id,
    read: 'ops.drivers',
    write: 'ops.drivers',
    orderBy: desc(shifts.startsAt),
    fields: [
      ref('driverId', 'drivers', { required: true, table: true }),
      ref('vehicleId', 'vehicles', { table: true }),
      { name: 'startsAt', type: 'datetime', required: true, table: true },
      { name: 'endsAt', type: 'datetime', required: true, table: true },
      text('note', { table: true }),
    ],
  },
  timeEntries: {
    table: timeEntries,
    id: timeEntries.id,
    read: 'ops.drivers',
    write: 'ops.drivers',
    orderBy: desc(timeEntries.clockInAt),
    fields: [
      ref('driverId', 'drivers', { required: true, table: true }),
      { name: 'clockInAt', type: 'datetime', required: true, table: true },
      { name: 'clockOutAt', type: 'datetime', table: true },
      int('breakMinutes', { table: true, max: 600 }),
    ],
  },
  damageReports: {
    table: damageReports,
    id: damageReports.id,
    read: 'ops.fleet',
    write: 'ops.fleet',
    orderBy: desc(damageReports.reportedAt),
    canDelete: false,
    fields: [
      ref('vehicleId', 'vehicles', { required: true, table: true }),
      ref('driverId', 'drivers', { table: true }),
      select('severity', ['minor', 'major', 'not_drivable'], { table: true }),
      { name: 'description', type: 'textarea', required: true, table: true },
      select('status', ['open', 'in_repair', 'resolved'], { table: true }),
    ],
  },
  vehicleClasses: {
    table: vehicleClasses,
    id: vehicleClasses.id,
    read: 'ops.pricing',
    write: 'ops.pricing',
    orderBy: asc(vehicleClasses.sortOrder),
    canDelete: false,
    fields: [
      text('code', { required: true, table: true, createOnly: true }),
      { name: 'name', type: 'localized', required: true, table: true },
      { name: 'description', type: 'localized', required: true },
      text('examples'),
      int('maxPassengers', { required: true, table: true, min: 1, max: 60 }),
      int('maxLuggage', { required: true, table: true, max: 80 }),
      money('basePriceCents', { table: true }),
      money('perKmCents', { table: true }),
      money('perHourCents', { table: true }),
      money('perDayCents', { table: true }),
      money('minFareCents', { table: true }),
      money('deadheadPerKmCents'),
      money('waitingPerMinuteCents'),
      int('tier', { min: 1, max: 5 }),
      int('sortOrder'),
      bool('onRequestOnly', { table: true }),
      bool('active', { table: true }),
    ],
    photo: true,
  },
  regionalRates: {
    table: regionalRates,
    id: regionalRates.id,
    read: 'ops.pricing',
    write: 'ops.pricing',
    orderBy: asc(regionalRates.name),
    fields: [
      text('name', { required: true, table: true }),
      decimal('lat', { required: true, min: -90, max: 90 }),
      decimal('lng', { required: true, min: -180, max: 180 }),
      decimal('radiusKm', { required: true, table: true, min: 1, max: 300 }),
      ref('vehicleClassId', 'vehicleClasses', { required: true, table: true }),
      money('basePriceCents', { table: true }),
      money('perKmCents', { table: true }),
      money('perHourCents', { table: true }),
      money('perDayCents'),
      money('minFareCents'),
      bool('active', { table: true }),
    ],
  },
  extras: {
    table: extras,
    id: extras.id,
    read: 'ops.pricing',
    write: 'ops.pricing',
    orderBy: asc(extras.sortOrder),
    fields: [
      text('code', { required: true, table: true, createOnly: true }),
      { name: 'name', type: 'localized', required: true, table: true },
      money('priceCents', { required: true, table: true }),
      int('maxQuantity', { required: true, min: 1, max: 10 }),
      int('sortOrder'),
      bool('active', { table: true }),
    ],
  },
  airports: {
    table: airports,
    id: airports.id,
    read: 'ops.pricing',
    write: 'ops.pricing',
    orderBy: asc(airports.iata),
    fields: [
      text('iata', { required: true, table: true }),
      text('name', { required: true, table: true }),
      decimal('lat', { required: true, min: -90, max: 90 }),
      decimal('lng', { required: true, min: -180, max: 180 }),
      decimal('radiusKm', { required: true, min: 0.2, max: 30 }),
      money('pickupFeeCents', { table: true, required: true }),
      money('dropoffFeeCents', { table: true, required: true }),
      money('parkingFeeCents', { table: true, required: true }),
      bool('active', { table: true }),
    ],
  },
  discountCodes: {
    table: discountCodes,
    id: discountCodes.id,
    read: 'ops.pricing',
    write: 'ops.pricing',
    orderBy: asc(discountCodes.code),
    fields: [
      // Left empty, a code is generated.
      text('code', { table: true }),
      select('kind', ['percent', 'amount', 'voucher'], { table: true }),
      int('value', { table: true }),
      money('balanceCents', { table: true }),
      text('note', { table: true }),
      { name: 'validFrom', type: 'datetime' },
      { name: 'validUntil', type: 'datetime', table: true },
      int('maxUses'),
      int('usedCount', { readonly: true, table: true }),
      money('minGrossCents', { required: true }),
      ref('companyId', 'companies'),
      bool('active', { table: true }),
    ],
  },
  fixedRoutes: {
    table: fixedRoutes,
    id: fixedRoutes.id,
    read: 'ops.pricing',
    write: 'ops.pricing',
    orderBy: asc(fixedRoutes.name),
    fields: [
      text('name', { required: true, table: true }),
      decimal('fromLat', { required: true }),
      decimal('fromLng', { required: true }),
      decimal('fromRadiusKm', { required: true, min: 0.2, max: 50 }),
      decimal('toLat', { required: true }),
      decimal('toLng', { required: true }),
      decimal('toRadiusKm', { required: true, min: 0.2, max: 50 }),
      ref('vehicleClassId', 'vehicleClasses', { required: true, table: true }),
      ref('companyId', 'companies', { table: true }),
      money('priceCents', { required: true, table: true }),
      bool('bidirectional'),
      bool('active', { table: true }),
    ],
  },
  holidays: {
    table: customHolidays,
    id: customHolidays.day,
    read: 'ops.pricing',
    write: 'ops.pricing',
    orderBy: asc(customHolidays.day),
    fields: [date('day', { required: true, table: true, createOnly: true }), text('name', { required: true, table: true })],
  },
  serviceAreas: {
    table: serviceAreas,
    id: serviceAreas.id,
    read: 'ops.pricing',
    write: 'ops.pricing',
    orderBy: asc(serviceAreas.name),
    fields: [
      text('name', { required: true, table: true }),
      decimal('lat', { required: true, table: true }),
      decimal('lng', { required: true, table: true }),
      decimal('radiusKm', { required: true, table: true, min: 1, max: 2000 }),
      bool('active', { table: true }),
    ],
  },
  complianceRules: {
    table: complianceRules,
    id: complianceRules.id,
    read: 'ops.fleet',
    write: 'ops.pricing',
    orderBy: asc(complianceRules.name),
    fields: [
      text('name', { required: true, table: true }),
      select('subject', ['driver', 'vehicle'], { table: true }),
      text('requirement', { required: true, table: true, options: [...REQUIREMENTS] }),
      ref('vehicleClassId', 'vehicleClasses', { table: true }),
      bool('airportOnly'),
      select('severity', ['block', 'warn'], { table: true }),
      bool('active', { table: true }),
    ],
  },
  companies: {
    table: companies,
    id: companies.id,
    read: 'ops.companies',
    write: 'ops.companies',
    orderBy: asc(companies.name),
    canCreate: false,
    canDelete: false,
    fields: [
      text('name', { required: true, table: true }),
      select('type', ['company', 'hotel', 'organizer', 'agency'], { table: true }),
      select('status', ['pending', 'active', 'suspended'], { table: true }),
      { name: 'billingEmail', type: 'email', required: true },
      text('vatId'),
      bool('invoiceEnabled', { table: true }),
      bool('monthlyStatement'),
      money('creditLimitCents', { required: true, table: true }),
      int('paymentTermsDays', { required: true, max: 90 }),
      decimal('discountPercent', { required: true, table: true, min: 0, max: 60 }),
      money('approvalThresholdCents'),
    ],
  },
  staff: {
    table: users,
    id: users.id,
    read: 'ops.users',
    write: 'ops.users',
    orderBy: asc(users.lastName),
    canDelete: false,
    where: sql`${inArray(users.role, ['admin', 'dispatcher'])}`,
    fields: [
      text('firstName', { required: true, table: true }),
      text('lastName', { required: true, table: true }),
      { name: 'email', type: 'email', required: true, table: true, createOnly: true },
      select('role', ['dispatcher', 'admin'], { table: true }),
      bool('active', { table: true }),
      { name: 'totpEnabledAt', type: 'datetime', readonly: true, table: true },
    ],
  },
};

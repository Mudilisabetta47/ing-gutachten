/**
 * GO-SHUTTLE data model.
 *
 * Money is always stored as integer cents (gross unless the column says `net`).
 * Timestamps are `timestamptz`; the business timezone is Europe/Berlin.
 * Columns ending in `Enc` hold AES-256-GCM ciphertext, `Hash` holds SHA-256 hex.
 */
import { sql } from 'drizzle-orm';
import {
  boolean,
  date,
  doublePrecision,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  primaryKey,
  serial,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';

const id = () => uuid('id').primaryKey().defaultRandom();
const createdAt = () => timestamp('created_at', { withTimezone: true }).notNull().defaultNow();
const updatedAt = () =>
  timestamp('updated_at', { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date());
const ts = (name: string) => timestamp(name, { withTimezone: true });

export type LocalizedText = { de: string; en: string; [locale: string]: string };
export type GeoPoint = { address: string; lat: number; lng: number; placeId?: string };

/* ───────────────────────── Enums ───────────────────────── */

export const userRole = pgEnum('user_role', ['customer', 'business', 'driver', 'dispatcher', 'admin']);
export const companyRole = pgEnum('company_role', ['owner', 'approver', 'booker', 'traveller']);
export const companyStatus = pgEnum('company_status', ['pending', 'active', 'suspended']);
export const tripType = pgEnum('trip_type', ['one_way', 'return', 'hourly']);
export const bookingStatus = pgEnum('booking_status', [
  'quote_requested',
  'pending_approval',
  'pending_payment',
  'confirmed',
  'completed',
  'cancelled',
  'rejected',
]);
export const paymentStatus = pgEnum('payment_status', [
  'not_required',
  'open',
  'processing',
  'paid',
  'failed',
  'refunded',
  'partially_refunded',
]);
export const paymentMethod = pgEnum('payment_method', ['online', 'invoice', 'manual', 'undecided', 'voucher']);
export const rideStatus = pgEnum('ride_status', [
  'unassigned',
  'assigned',
  'accepted',
  'en_route',
  'arrived',
  'passenger_on_board',
  'in_progress',
  'destination_reached',
  'completed',
  'cancelled',
]);
export const vehicleStatus = pgEnum('vehicle_status', ['active', 'maintenance', 'inactive']);
export const driverStatus = pgEnum('driver_status', ['active', 'on_leave', 'inactive']);
export const invoiceType = pgEnum('invoice_type', ['invoice', 'statement', 'credit_note']);
export const invoiceStatus = pgEnum('invoice_status', ['issued', 'paid', 'void']);

/* ───────────────────────── Identity ───────────────────────── */

export const users = pgTable(
  'users',
  {
    id: id(),
    email: text('email').notNull(),
    passwordHash: text('password_hash'),
    role: userRole('role').notNull().default('customer'),
    firstName: text('first_name').notNull().default(''),
    lastName: text('last_name').notNull().default(''),
    phone: text('phone'),
    locale: text('locale').notNull().default('de'),
    active: boolean('active').notNull().default(true),
    emailVerifiedAt: ts('email_verified_at'),
    totpSecretEnc: text('totp_secret_enc'),
    totpEnabledAt: ts('totp_enabled_at'),
    totpLastStep: integer('totp_last_step'),
    recoveryCodeHashes: jsonb('recovery_code_hashes').$type<string[]>().notNull().default([]),
    failedLoginCount: integer('failed_login_count').notNull().default(0),
    lockedUntil: ts('locked_until'),
    stripeCustomerId: text('stripe_customer_id'),
    billingAddress: jsonb('billing_address').$type<BillingAddress>(),
    /** Rights a dispatcher holds in addition to the role, granted by an administrator. */
    extraPermissions: jsonb('extra_permissions').$type<string[]>().notNull().default([]),
    /** Set when the person had their account erased; the row stays for accounting references. */
    deletedAt: ts('deleted_at'),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [uniqueIndex('users_email_uq').on(sql`lower(${t.email})`)],
);

export type BillingAddress = {
  company?: string;
  name?: string;
  street: string;
  zip: string;
  city: string;
  country: string;
  vatId?: string;
};

export const sessions = pgTable(
  'sessions',
  {
    tokenHash: text('token_hash').primaryKey(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    mfaVerified: boolean('mfa_verified').notNull().default(false),
    expiresAt: ts('expires_at').notNull(),
    lastSeenAt: ts('last_seen_at').notNull().defaultNow(),
    ip: text('ip'),
    userAgent: text('user_agent'),
    createdAt: createdAt(),
  },
  (t) => [index('sessions_user_idx').on(t.userId)],
);

export const authTokens = pgTable('auth_tokens', {
  tokenHash: text('token_hash').primaryKey(),
  userId: uuid('user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  type: text('type').$type<'verify_email' | 'reset_password' | 'invite'>().notNull(),
  expiresAt: ts('expires_at').notNull(),
  usedAt: ts('used_at'),
  createdAt: createdAt(),
});

export const addresses = pgTable(
  'saved_addresses',
  {
    id: id(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    label: text('label').notNull(),
    address: text('address').notNull(),
    lat: doublePrecision('lat').notNull(),
    lng: doublePrecision('lng').notNull(),
    createdAt: createdAt(),
  },
  (t) => [index('saved_addresses_user_idx').on(t.userId)],
);

/* ───────────────────────── Business customers ───────────────────────── */

export const companies = pgTable('companies', {
  id: id(),
  name: text('name').notNull(),
  type: text('type').$type<'company' | 'hotel' | 'organizer' | 'agency'>().notNull().default('company'),
  status: companyStatus('status').notNull().default('pending'),
  billingEmail: text('billing_email').notNull(),
  phone: text('phone'),
  address: jsonb('address').$type<BillingAddress>(),
  vatId: text('vat_id'),
  invoiceEnabled: boolean('invoice_enabled').notNull().default(false),
  monthlyStatement: boolean('monthly_statement').notNull().default(true),
  creditLimitCents: integer('credit_limit_cents').notNull().default(0),
  paymentTermsDays: integer('payment_terms_days').notNull().default(14),
  discountPercent: doublePrecision('discount_percent').notNull().default(0),
  approvalThresholdCents: integer('approval_threshold_cents'),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const costCenters = pgTable(
  'cost_centers',
  {
    id: id(),
    companyId: uuid('company_id')
      .notNull()
      .references(() => companies.id, { onDelete: 'cascade' }),
    code: text('code').notNull(),
    name: text('name').notNull(),
    active: boolean('active').notNull().default(true),
  },
  (t) => [uniqueIndex('cost_centers_code_uq').on(t.companyId, t.code)],
);

export const companyMembers = pgTable(
  'company_members',
  {
    companyId: uuid('company_id')
      .notNull()
      .references(() => companies.id, { onDelete: 'cascade' }),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    role: companyRole('role').notNull().default('booker'),
    costCenterId: uuid('cost_center_id').references(() => costCenters.id, { onDelete: 'set null' }),
    requiresApproval: boolean('requires_approval').notNull().default(false),
    active: boolean('active').notNull().default(true),
    createdAt: createdAt(),
  },
  (t) => [primaryKey({ columns: [t.companyId, t.userId] }), uniqueIndex('company_members_user_uq').on(t.userId)],
);

/** Passenger directory of a company – people who are booked for, no login needed. */
export const passengers = pgTable(
  'passengers',
  {
    id: id(),
    companyId: uuid('company_id')
      .notNull()
      .references(() => companies.id, { onDelete: 'cascade' }),
    firstName: text('first_name').notNull(),
    lastName: text('last_name').notNull(),
    email: text('email'),
    phone: text('phone'),
    costCenterId: uuid('cost_center_id').references(() => costCenters.id, { onDelete: 'set null' }),
    notes: text('notes'),
    createdAt: createdAt(),
  },
  (t) => [index('passengers_company_idx').on(t.companyId)],
);

export const apiKeys = pgTable(
  'api_keys',
  {
    id: id(),
    companyId: uuid('company_id')
      .notNull()
      .references(() => companies.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    prefix: text('prefix').notNull(),
    keyHash: text('key_hash').notNull(),
    createdByUserId: uuid('created_by_user_id').references(() => users.id, { onDelete: 'set null' }),
    lastUsedAt: ts('last_used_at'),
    revokedAt: ts('revoked_at'),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex('api_keys_hash_uq').on(t.keyHash)],
);

/* ───────────────────────── Pricing configuration ───────────────────────── */

export const vehicleClasses = pgTable('vehicle_classes', {
  id: id(),
  code: text('code').notNull().unique(),
  name: jsonb('name').$type<LocalizedText>().notNull(),
  description: jsonb('description').$type<LocalizedText>().notNull(),
  examples: text('examples').notNull().default(''),
  maxPassengers: integer('max_passengers').notNull(),
  maxLuggage: integer('max_luggage').notNull(),
  sortOrder: integer('sort_order').notNull().default(0),
  active: boolean('active').notNull().default(true),
  /** Quality level (1 basic – 5 top); dispatch warns when a lower level is assigned. */
  tier: integer('tier').notNull().default(2),
  /* Rates. A class without rates (all null) is priced "on request". */
  basePriceCents: integer('base_price_cents'),
  perKmCents: integer('per_km_cents'),
  perHourCents: integer('per_hour_cents'),
  minFareCents: integer('min_fare_cents'),
  deadheadPerKmCents: integer('deadhead_per_km_cents'),
  waitingPerMinuteCents: integer('waiting_per_minute_cents'),
  /** Day rate for hourly bookings; used whenever it is cheaper than the hours. */
  perDayCents: integer('per_day_cents'),
  /** No instant price: every booking of this class starts as an enquiry. */
  onRequestOnly: boolean('on_request_only').notNull().default(false),
  /** Storage key of the photograph uploaded in the admin area. */
  imageKey: text('image_key'),
});

export type PricingSettingsData = {
  currency: 'EUR';
  vatRatePercent: number;
  nightStart: string; // "22:00"
  nightEnd: string; // "06:00"
  nightSurchargePercent: number;
  weekendSurchargePercent: number;
  holidaySurchargePercent: number;
  holidayRegion: string; // German state code, e.g. "HB"
  returnDiscountPercent: number;
  hourlyMinimumHours: number;
  hourlyIncludedKmPerHour: number;
  freeWaitingMinutes: number;
  freeWaitingMinutesAirport: number;
  minLeadTimeMinutes: number;
  maxAutoPriceKm: number;
  deadheadFreeKm: number;
  baseLat: number;
  baseLng: number;
  baseLabel: string;
  freeCancellationHours: number;
  lateCancellationFeePercent: number;
  quoteValidityMinutes: number;
  /** Hours one day rate covers. */
  dayRateHours: number;
  /** Recorded waiting time: proposed for review, or billed as soon as the ride ends. */
  waitingBilling: 'review' | 'automatic';
};

export const pricingSettings = pgTable('pricing_settings', {
  id: integer('id').primaryKey().default(1),
  data: jsonb('data').$type<PricingSettingsData>().notNull(),
  updatedAt: updatedAt(),
});

export const extras = pgTable('extras', {
  id: id(),
  code: text('code').$type<string>().notNull().unique(),
  name: jsonb('name').$type<LocalizedText>().notNull(),
  priceCents: integer('price_cents').notNull().default(0),
  maxQuantity: integer('max_quantity').notNull().default(1),
  active: boolean('active').notNull().default(true),
  sortOrder: integer('sort_order').notNull().default(0),
});

export const airports = pgTable('airports', {
  id: id(),
  iata: text('iata').notNull().unique(),
  name: text('name').notNull(),
  lat: doublePrecision('lat').notNull(),
  lng: doublePrecision('lng').notNull(),
  radiusKm: doublePrecision('radius_km').notNull().default(2.5),
  pickupFeeCents: integer('pickup_fee_cents').notNull().default(0),
  dropoffFeeCents: integer('dropoff_fee_cents').notNull().default(0),
  parkingFeeCents: integer('parking_fee_cents').notNull().default(0),
  active: boolean('active').notNull().default(true),
});

export const discountCodes = pgTable('discount_codes', {
  id: id(),
  code: text('code').notNull().unique(),
  kind: text('kind').$type<'percent' | 'amount' | 'voucher'>().notNull(),
  value: integer('value').notNull(), // percent (0-100) or cents
  /** Remaining credit of a voucher; a voucher is a means of payment, not a price reduction. */
  balanceCents: integer('balance_cents'),
  note: text('note'),
  validFrom: ts('valid_from'),
  validUntil: ts('valid_until'),
  maxUses: integer('max_uses'),
  usedCount: integer('used_count').notNull().default(0),
  minGrossCents: integer('min_gross_cents').notNull().default(0),
  companyId: uuid('company_id').references(() => companies.id, { onDelete: 'cascade' }),
  active: boolean('active').notNull().default(true),
});

export const fixedRoutes = pgTable('fixed_routes', {
  id: id(),
  name: text('name').notNull(),
  fromLat: doublePrecision('from_lat').notNull(),
  fromLng: doublePrecision('from_lng').notNull(),
  fromRadiusKm: doublePrecision('from_radius_km').notNull().default(3),
  toLat: doublePrecision('to_lat').notNull(),
  toLng: doublePrecision('to_lng').notNull(),
  toRadiusKm: doublePrecision('to_radius_km').notNull().default(3),
  vehicleClassId: uuid('vehicle_class_id')
    .notNull()
    .references(() => vehicleClasses.id, { onDelete: 'cascade' }),
  companyId: uuid('company_id').references(() => companies.id, { onDelete: 'cascade' }),
  priceCents: integer('price_cents').notNull(),
  bidirectional: boolean('bidirectional').notNull().default(true),
  active: boolean('active').notNull().default(true),
});

/** Per-class contract conditions of a business customer. */
export const companyRates = pgTable(
  'company_rates',
  {
    companyId: uuid('company_id')
      .notNull()
      .references(() => companies.id, { onDelete: 'cascade' }),
    vehicleClassId: uuid('vehicle_class_id')
      .notNull()
      .references(() => vehicleClasses.id, { onDelete: 'cascade' }),
    basePriceCents: integer('base_price_cents'),
    perKmCents: integer('per_km_cents'),
    perHourCents: integer('per_hour_cents'),
    minFareCents: integer('min_fare_cents'),
    perDayCents: integer('per_day_cents'),
  },
  (t) => [primaryKey({ columns: [t.companyId, t.vehicleClassId] })],
);

/** Tariff of a region: overrides the class rates for pickups inside the circle. */
export const regionalRates = pgTable('regional_rates', {
  id: id(),
  name: text('name').notNull(),
  lat: doublePrecision('lat').notNull(),
  lng: doublePrecision('lng').notNull(),
  radiusKm: doublePrecision('radius_km').notNull(),
  vehicleClassId: uuid('vehicle_class_id')
    .notNull()
    .references(() => vehicleClasses.id, { onDelete: 'cascade' }),
  basePriceCents: integer('base_price_cents'),
  perKmCents: integer('per_km_cents'),
  perHourCents: integer('per_hour_cents'),
  perDayCents: integer('per_day_cents'),
  minFareCents: integer('min_fare_cents'),
  active: boolean('active').notNull().default(true),
});

export const customHolidays = pgTable('custom_holidays', {
  day: date('day').primaryKey(),
  name: text('name').notNull(),
});

export const serviceAreas = pgTable('service_areas', {
  id: id(),
  name: text('name').notNull(),
  lat: doublePrecision('lat').notNull(),
  lng: doublePrecision('lng').notNull(),
  radiusKm: doublePrecision('radius_km').notNull(),
  active: boolean('active').notNull().default(true),
});

/* ───────────────────────── Booking & rides ───────────────────────── */

export type StoredRoute = {
  provider: string;
  distanceM: number;
  durationS: number;
  trafficAware: boolean;
  estimated: boolean;
  geometry: [number, number][]; // [lng, lat]
};

export type QuoteRequestData = {
  tripType: 'one_way' | 'return' | 'hourly';
  pickup: GeoPoint;
  dropoff: GeoPoint | null;
  stops: GeoPoint[];
  pickupAt: string; // ISO
  returnAt: string | null;
  durationHours: number | null;
  passengers: number;
  luggage: number;
  extras: { code: string; quantity: number }[];
  extraWaitingMinutes: number;
  discountCode: string | null;
};

export type PriceLine = {
  code: string;
  label: LocalizedText;
  amountCents: number;
};

export type ClassPrice = {
  vehicleClassId: string;
  code: string;
  grossCents: number | null; // null → on request
  netCents: number | null;
  vatCents: number | null;
  vatRatePercent: number;
  fixedRoute: boolean;
  lines: PriceLine[];
  onRequestReason: string | null;
  capacityOk: boolean;
};

export const quotes = pgTable('quotes', {
  id: id(),
  request: jsonb('request').$type<QuoteRequestData>().notNull(),
  route: jsonb('route').$type<StoredRoute | null>(),
  returnRoute: jsonb('return_route').$type<StoredRoute | null>(),
  prices: jsonb('prices').$type<ClassPrice[]>().notNull(),
  serviceAreaOk: boolean('service_area_ok').notNull(),
  companyId: uuid('company_id').references(() => companies.id, { onDelete: 'cascade' }),
  userId: uuid('user_id').references(() => users.id, { onDelete: 'set null' }),
  expiresAt: ts('expires_at').notNull(),
  createdAt: createdAt(),
});

export const bookings = pgTable(
  'bookings',
  {
    id: id(),
    reference: text('reference').notNull().unique(),
    status: bookingStatus('status').notNull(),
    tripType: tripType('trip_type').notNull(),
    userId: uuid('user_id').references(() => users.id, { onDelete: 'set null' }),
    companyId: uuid('company_id').references(() => companies.id, { onDelete: 'restrict' }),
    costCenterId: uuid('cost_center_id').references(() => costCenters.id, { onDelete: 'set null' }),
    passengerDirectoryId: uuid('passenger_directory_id').references(() => passengers.id, { onDelete: 'set null' }),
    quoteId: uuid('quote_id').references(() => quotes.id, { onDelete: 'set null' }),
    vehicleClassId: uuid('vehicle_class_id')
      .notNull()
      .references(() => vehicleClasses.id),

    pickup: jsonb('pickup').$type<GeoPoint>().notNull(),
    dropoff: jsonb('dropoff').$type<GeoPoint | null>(),
    stops: jsonb('stops').$type<GeoPoint[]>().notNull().default([]),
    pickupAt: ts('pickup_at').notNull(),
    returnAt: ts('return_at'),
    durationHours: integer('duration_hours'),
    distanceM: integer('distance_m'),
    durationS: integer('duration_s'),
    route: jsonb('route').$type<StoredRoute | null>(),

    passengerCount: integer('passenger_count').notNull(),
    luggageCount: integer('luggage_count').notNull(),
    extras: jsonb('extras').$type<{ code: string; quantity: number }[]>().notNull().default([]),
    extraWaitingMinutes: integer('extra_waiting_minutes').notNull().default(0),
    flightNumber: text('flight_number'),
    wishes: text('wishes'),

    customerType: text('customer_type').$type<'private' | 'business'>().notNull().default('private'),
    contactName: text('contact_name').notNull(),
    contactEmail: text('contact_email').notNull(),
    contactPhone: text('contact_phone').notNull(),
    passengerName: text('passenger_name'),
    passengerPhone: text('passenger_phone'),
    billingAddress: jsonb('billing_address').$type<BillingAddress | null>(),

    lines: jsonb('lines').$type<PriceLine[]>().notNull().default([]),
    netCents: integer('net_cents'),
    vatCents: integer('vat_cents'),
    grossCents: integer('gross_cents'),
    vatRatePercent: doublePrecision('vat_rate_percent'),
    currency: text('currency').notNull().default('EUR'),
    discountCodeId: uuid('discount_code_id').references(() => discountCodes.id, { onDelete: 'set null' }),
    voucherId: uuid('voucher_id').references(() => discountCodes.id, { onDelete: 'set null' }),
    /** Part of the gross price settled by a voucher. */
    voucherCents: integer('voucher_cents').notNull().default(0),

    paymentMethod: paymentMethod('payment_method').notNull().default('undecided'),
    paymentStatus: paymentStatus('payment_status').notNull().default('open'),

    locale: text('locale').notNull().default('de'),
    source: text('source').$type<'web' | 'portal' | 'business' | 'ops' | 'api'>().notNull().default('web'),
    accessTokenHash: text('access_token_hash').notNull(),
    idempotencyKey: text('idempotency_key'),

    approvedByUserId: uuid('approved_by_user_id').references(() => users.id, { onDelete: 'set null' }),
    approvedAt: ts('approved_at'),
    cancellationRequestedAt: ts('cancellation_requested_at'),
    cancellationReason: text('cancellation_reason'),
    cancelledAt: ts('cancelled_at'),
    cancellationFeeCents: integer('cancellation_fee_cents'),
    confirmedAt: ts('confirmed_at'),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    index('bookings_user_idx').on(t.userId),
    index('bookings_company_idx').on(t.companyId),
    index('bookings_pickup_idx').on(t.pickupAt),
    index('bookings_status_idx').on(t.status),
    uniqueIndex('bookings_idem_uq').on(t.idempotencyKey),
  ],
);

export type BookingChange = {
  pickup: GeoPoint;
  dropoff: GeoPoint | null;
  stops: GeoPoint[];
  pickupAt: string; // ISO
  returnAt: string | null;
  durationHours: number | null;
  passengers: number;
  luggage: number;
  flightNumber: string | null;
  wishes: string | null;
};

/** A customer's wish to change a confirmed ride, priced on the server when it was made. */
export const changeRequests = pgTable(
  'change_requests',
  {
    id: id(),
    bookingId: uuid('booking_id')
      .notNull()
      .references(() => bookings.id, { onDelete: 'cascade' }),
    data: jsonb('data').$type<BookingChange>().notNull(),
    route: jsonb('route').$type<StoredRoute | null>(),
    returnRoute: jsonb('return_route').$type<StoredRoute | null>(),
    price: jsonb('price').$type<ClassPrice>().notNull(),
    message: text('message'),
    status: text('status').$type<'open' | 'approved' | 'rejected' | 'withdrawn'>().notNull().default('open'),
    response: text('response'),
    createdByUserId: uuid('created_by_user_id').references(() => users.id, { onDelete: 'set null' }),
    decidedByUserId: uuid('decided_by_user_id').references(() => users.id, { onDelete: 'set null' }),
    decidedAt: ts('decided_at'),
    createdAt: createdAt(),
  },
  (t) => [index('change_requests_booking_idx').on(t.bookingId), index('change_requests_status_idx').on(t.status)],
);

/** Every change to an agreed price, with its reason: waiting time, manual corrections, changes. */
export const priceAdjustments = pgTable(
  'price_adjustments',
  {
    id: id(),
    bookingId: uuid('booking_id')
      .notNull()
      .references(() => bookings.id, { onDelete: 'cascade' }),
    rideId: uuid('ride_id'),
    kind: text('kind').$type<'waiting' | 'manual' | 'change'>().notNull(),
    deltaCents: integer('delta_cents').notNull(),
    oldGrossCents: integer('old_gross_cents'),
    newGrossCents: integer('new_gross_cents'),
    minutes: integer('minutes'),
    reason: text('reason').notNull(),
    status: text('status').$type<'pending' | 'applied' | 'waived'>().notNull().default('pending'),
    createdByUserId: uuid('created_by_user_id').references(() => users.id, { onDelete: 'set null' }),
    decidedByUserId: uuid('decided_by_user_id').references(() => users.id, { onDelete: 'set null' }),
    decidedAt: ts('decided_at'),
    createdAt: createdAt(),
  },
  (t) => [index('price_adjustments_booking_idx').on(t.bookingId), uniqueIndex('price_adjustments_waiting_uq').on(t.rideId, t.kind)],
);

export const vehicles = pgTable('vehicles', {
  id: id(),
  plate: text('plate').notNull().unique(),
  manufacturer: text('manufacturer').notNull(),
  model: text('model').notNull(),
  year: integer('year'),
  color: text('color'),
  seats: integer('seats').notNull(),
  luggageCapacity: integer('luggage_capacity').notNull().default(2),
  vehicleClassId: uuid('vehicle_class_id')
    .notNull()
    .references(() => vehicleClasses.id),
  status: vehicleStatus('status').notNull().default('active'),
  odometerKm: integer('odometer_km').notNull().default(0),
  insuranceValidUntil: date('insurance_valid_until'),
  inspectionValidUntil: date('inspection_valid_until'), // HU
  nextServiceAt: date('next_service_at'),
  nextServiceKm: integer('next_service_km'),
  notes: text('notes'),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const drivers = pgTable('drivers', {
  id: id(),
  userId: uuid('user_id')
    .notNull()
    .unique()
    .references(() => users.id, { onDelete: 'restrict' }),
  employeeNumber: text('employee_number').unique(),
  status: driverStatus('status').notNull().default('active'),
  employmentType: text('employment_type').$type<'full_time' | 'part_time' | 'mini_job' | 'freelance'>().notNull().default('full_time'),
  hireDate: date('hire_date'),
  birthDateEnc: text('birth_date_enc'),
  licenseNumberEnc: text('license_number_enc'),
  licenseClasses: text('license_classes').notNull().default('B'),
  licenseValidUntil: date('license_valid_until'),
  passengerPermitNumberEnc: text('passenger_permit_number_enc'),
  passengerPermitValidUntil: date('passenger_permit_valid_until'), // Fahrerlaubnis zur Fahrgastbeförderung
  medicalCheckValidUntil: date('medical_check_valid_until'),
  notes: text('notes'),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const rides = pgTable(
  'rides',
  {
    id: id(),
    bookingId: uuid('booking_id')
      .notNull()
      .references(() => bookings.id, { onDelete: 'cascade' }),
    leg: integer('leg').notNull().default(1), // 1 outbound, 2 return
    /** Groups travel in several vehicles: one ride per vehicle and leg. */
    unit: integer('unit').notNull().default(1),
    status: rideStatus('status').notNull().default('unassigned'),
    pickup: jsonb('pickup').$type<GeoPoint>().notNull(),
    dropoff: jsonb('dropoff').$type<GeoPoint | null>(),
    stops: jsonb('stops').$type<GeoPoint[]>().notNull().default([]),
    pickupAt: ts('pickup_at').notNull(),
    expectedEndAt: ts('expected_end_at').notNull(),
    driverId: uuid('driver_id').references(() => drivers.id, { onDelete: 'set null' }),
    vehicleId: uuid('vehicle_id').references(() => vehicles.id, { onDelete: 'set null' }),
    deadheadKm: doublePrecision('deadhead_km'),
    acceptedAt: ts('accepted_at'),
    enRouteAt: ts('en_route_at'),
    arrivedAt: ts('arrived_at'),
    onBoardAt: ts('on_board_at'),
    reachedAt: ts('reached_at'),
    completedAt: ts('completed_at'),
    odometerStartKm: integer('odometer_start_km'),
    odometerEndKm: integer('odometer_end_km'),
    waitingMinutes: integer('waiting_minutes').notNull().default(0),
    signatureEnc: text('signature_enc'),
    signedByName: text('signed_by_name'),
    etaAt: ts('eta_at'),
    delayMinutes: integer('delay_minutes').notNull().default(0),
    delayNotifiedAt: ts('delay_notified_at'),
    /** Part of the signed tracking link; changing it revokes links already sent. */
    trackingNonce: text('tracking_nonce').notNull().default(sql`gen_random_uuid()::text`),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    index('rides_pickup_idx').on(t.pickupAt),
    index('rides_driver_idx').on(t.driverId, t.pickupAt),
    index('rides_vehicle_idx').on(t.vehicleId, t.pickupAt),
    uniqueIndex('rides_booking_leg_uq').on(t.bookingId, t.leg, t.unit),
  ],
);

export const rideEvents = pgTable(
  'ride_events',
  {
    id: id(),
    rideId: uuid('ride_id')
      .notNull()
      .references(() => rides.id, { onDelete: 'cascade' }),
    actorUserId: uuid('actor_user_id').references(() => users.id, { onDelete: 'set null' }),
    type: text('type').notNull(),
    fromStatus: rideStatus('from_status'),
    toStatus: rideStatus('to_status'),
    lat: doublePrecision('lat'),
    lng: doublePrecision('lng'),
    note: text('note'),
    createdAt: createdAt(),
  },
  (t) => [index('ride_events_ride_idx').on(t.rideId, t.createdAt)],
);

export const positions = pgTable(
  'positions',
  {
    id: serial('id').primaryKey(),
    rideId: uuid('ride_id')
      .notNull()
      .references(() => rides.id, { onDelete: 'cascade' }),
    driverId: uuid('driver_id')
      .notNull()
      .references(() => drivers.id, { onDelete: 'cascade' }),
    lat: doublePrecision('lat').notNull(),
    lng: doublePrecision('lng').notNull(),
    accuracyM: doublePrecision('accuracy_m'),
    speedMps: doublePrecision('speed_mps'),
    heading: doublePrecision('heading'),
    recordedAt: ts('recorded_at').notNull(),
  },
  (t) => [index('positions_ride_idx').on(t.rideId, t.recordedAt)],
);

/* ───────────────────────── Finance ───────────────────────── */

export const payments = pgTable(
  'payments',
  {
    id: id(),
    bookingId: uuid('booking_id').references(() => bookings.id, { onDelete: 'cascade' }),
    invoiceId: uuid('invoice_id'),
    provider: text('provider').$type<'stripe' | 'invoice' | 'manual'>().notNull(),
    providerSessionId: text('provider_session_id'),
    providerPaymentIntentId: text('provider_payment_intent_id'),
    status: paymentStatus('status').notNull(),
    amountCents: integer('amount_cents').notNull(),
    refundedCents: integer('refunded_cents').notNull().default(0),
    currency: text('currency').notNull().default('EUR'),
    note: text('note'),
    createdByUserId: uuid('created_by_user_id').references(() => users.id, { onDelete: 'set null' }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index('payments_booking_idx').on(t.bookingId), uniqueIndex('payments_session_uq').on(t.providerSessionId)],
);

export const stripeEvents = pgTable('stripe_events', {
  id: text('id').primaryKey(),
  type: text('type').notNull(),
  receivedAt: createdAt(),
});

export type InvoiceLine = { description: string; quantity: number; unitNetCents: number; netCents: number; vatRatePercent: number };

export const invoices = pgTable(
  'invoices',
  {
    id: id(),
    number: text('number').notNull().unique(),
    type: invoiceType('type').notNull(),
    status: invoiceStatus('status').notNull(),
    bookingId: uuid('booking_id').references(() => bookings.id, { onDelete: 'restrict' }),
    companyId: uuid('company_id').references(() => companies.id, { onDelete: 'restrict' }),
    userId: uuid('user_id').references(() => users.id, { onDelete: 'set null' }),
    relatedInvoiceId: uuid('related_invoice_id'),
    bookingIds: jsonb('booking_ids').$type<string[]>().notNull().default([]),
    periodStart: date('period_start'),
    periodEnd: date('period_end'),
    recipient: jsonb('recipient').$type<BillingAddress & { email: string }>().notNull(),
    lines: jsonb('lines').$type<InvoiceLine[]>().notNull(),
    netCents: integer('net_cents').notNull(),
    vatCents: integer('vat_cents').notNull(),
    grossCents: integer('gross_cents').notNull(),
    currency: text('currency').notNull().default('EUR'),
    locale: text('locale').notNull().default('de'),
    pdfKey: text('pdf_key'),
    paidByVoucherCents: integer('paid_by_voucher_cents').notNull().default(0),
    issuedAt: ts('issued_at').notNull(),
    dueAt: ts('due_at'),
    paidAt: ts('paid_at'),
    createdAt: createdAt(),
  },
  (t) => [index('invoices_company_idx').on(t.companyId), index('invoices_user_idx').on(t.userId)],
);

export const invoiceCounters = pgTable(
  'invoice_counters',
  {
    year: integer('year').notNull(),
    series: text('series').notNull(),
    lastNumber: integer('last_number').notNull().default(0),
  },
  (t) => [primaryKey({ columns: [t.year, t.series] })],
);

/* ───────────────────────── Fleet & personnel ───────────────────────── */

export const shifts = pgTable(
  'shifts',
  {
    id: id(),
    driverId: uuid('driver_id')
      .notNull()
      .references(() => drivers.id, { onDelete: 'cascade' }),
    vehicleId: uuid('vehicle_id').references(() => vehicles.id, { onDelete: 'set null' }),
    startsAt: ts('starts_at').notNull(),
    endsAt: ts('ends_at').notNull(),
    note: text('note'),
  },
  (t) => [index('shifts_driver_idx').on(t.driverId, t.startsAt)],
);

export const timeEntries = pgTable(
  'time_entries',
  {
    id: id(),
    driverId: uuid('driver_id')
      .notNull()
      .references(() => drivers.id, { onDelete: 'cascade' }),
    clockInAt: ts('clock_in_at').notNull(),
    clockOutAt: ts('clock_out_at'),
    breakMinutes: integer('break_minutes').notNull().default(0),
  },
  (t) => [index('time_entries_driver_idx').on(t.driverId, t.clockInAt)],
);

export const documents = pgTable(
  'documents',
  {
    id: id(),
    ownerType: text('owner_type').$type<'vehicle' | 'driver' | 'company' | 'damage'>().notNull(),
    ownerId: uuid('owner_id').notNull(),
    kind: text('kind').notNull(), // insurance, registration, license, passenger_permit, …
    filename: text('filename').notNull(),
    mime: text('mime').notNull(),
    sizeBytes: integer('size_bytes').notNull(),
    storageKey: text('storage_key').notNull(),
    validUntil: date('valid_until'),
    reminderSentAt: ts('reminder_sent_at'),
    uploadedByUserId: uuid('uploaded_by_user_id').references(() => users.id, { onDelete: 'set null' }),
    createdAt: createdAt(),
  },
  (t) => [index('documents_owner_idx').on(t.ownerType, t.ownerId)],
);

export const damageReports = pgTable('damage_reports', {
  id: id(),
  vehicleId: uuid('vehicle_id')
    .notNull()
    .references(() => vehicles.id, { onDelete: 'cascade' }),
  driverId: uuid('driver_id').references(() => drivers.id, { onDelete: 'set null' }),
  rideId: uuid('ride_id').references(() => rides.id, { onDelete: 'set null' }),
  severity: text('severity').$type<'minor' | 'major' | 'not_drivable'>().notNull(),
  description: text('description').notNull(),
  status: text('status').$type<'open' | 'in_repair' | 'resolved'>().notNull().default('open'),
  reportedAt: createdAt(),
  resolvedAt: ts('resolved_at'),
});

export const vehicleHandovers = pgTable('vehicle_handovers', {
  id: id(),
  vehicleId: uuid('vehicle_id')
    .notNull()
    .references(() => vehicles.id, { onDelete: 'cascade' }),
  driverId: uuid('driver_id')
    .notNull()
    .references(() => drivers.id, { onDelete: 'cascade' }),
  type: text('type').$type<'takeover' | 'return'>().notNull(),
  odometerKm: integer('odometer_km').notNull(),
  fuelPercent: integer('fuel_percent'),
  clean: boolean('clean').notNull().default(true),
  notes: text('notes'),
  createdAt: createdAt(),
});

export const complianceRules = pgTable('compliance_rules', {
  id: id(),
  name: text('name').notNull(),
  subject: text('subject').$type<'driver' | 'vehicle'>().notNull(),
  requirement: text('requirement').notNull(), // field or document kind, see server/compliance
  vehicleClassId: uuid('vehicle_class_id').references(() => vehicleClasses.id, { onDelete: 'cascade' }),
  airportOnly: boolean('airport_only').notNull().default(false),
  severity: text('severity').$type<'block' | 'warn'>().notNull().default('block'),
  active: boolean('active').notNull().default(true),
});

/* ───────────────────────── Operations ───────────────────────── */

export const supportTickets = pgTable(
  'support_tickets',
  {
    id: id(),
    userId: uuid('user_id').references(() => users.id, { onDelete: 'cascade' }),
    contactName: text('contact_name').notNull(),
    contactEmail: text('contact_email').notNull(),
    bookingId: uuid('booking_id').references(() => bookings.id, { onDelete: 'set null' }),
    subject: text('subject').notNull(),
    status: text('status').$type<'open' | 'answered' | 'closed'>().notNull().default('open'),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index('support_user_idx').on(t.userId)],
);

export const messages = pgTable(
  'messages',
  {
    id: id(),
    driverId: uuid('driver_id').references(() => drivers.id, { onDelete: 'cascade' }),
    ticketId: uuid('ticket_id').references(() => supportTickets.id, { onDelete: 'cascade' }),
    /** Internal note of the control room on a booking. */
    bookingId: uuid('booking_id').references(() => bookings.id, { onDelete: 'cascade' }),
    senderUserId: uuid('sender_user_id').references(() => users.id, { onDelete: 'set null' }),
    fromStaff: boolean('from_staff').notNull(),
    body: text('body').notNull(),
    readAt: ts('read_at'),
    createdAt: createdAt(),
  },
  (t) => [index('messages_driver_idx').on(t.driverId, t.createdAt), index('messages_ticket_idx').on(t.ticketId), index('messages_booking_idx').on(t.bookingId)],
);

export const notifications = pgTable(
  'notifications',
  {
    id: id(),
    channel: text('channel').$type<'email' | 'sms'>().notNull(),
    recipient: text('recipient').notNull(),
    template: text('template').notNull(),
    locale: text('locale').notNull(),
    data: jsonb('data').$type<Record<string, unknown>>().notNull(),
    status: text('status').$type<'pending' | 'sending' | 'sent' | 'failed' | 'skipped'>().notNull().default('pending'),
    attempts: integer('attempts').notNull().default(0),
    lastError: text('last_error'),
    sendAfter: ts('send_after').notNull().defaultNow(),
    sentAt: ts('sent_at'),
    createdAt: createdAt(),
  },
  (t) => [index('notifications_due_idx').on(t.status, t.sendAfter)],
);

export const auditLogs = pgTable(
  'audit_logs',
  {
    id: serial('id').primaryKey(),
    actorUserId: uuid('actor_user_id'),
    action: text('action').notNull(),
    entity: text('entity').notNull(),
    entityId: text('entity_id'),
    data: jsonb('data').$type<Record<string, unknown>>(),
    ip: text('ip'),
    createdAt: createdAt(),
  },
  (t) => [index('audit_entity_idx').on(t.entity, t.entityId), index('audit_created_idx').on(t.createdAt)],
);

export const contentPages = pgTable(
  'content_pages',
  {
    slug: text('slug').notNull(),
    locale: text('locale').notNull(),
    title: text('title').notNull(),
    body: text('body').notNull(), // restricted markdown, rendered without raw HTML
    updatedAt: updatedAt(),
    updatedByUserId: uuid('updated_by_user_id').references(() => users.id, { onDelete: 'set null' }),
  },
  (t) => [primaryKey({ columns: [t.slug, t.locale] })],
);

export type ProviderSettingsData = {
  legalName: string;
  brandName: string;
  street: string;
  zip: string;
  city: string;
  country: string;
  phone: string;
  email: string;
  managingDirector: string;
  registerCourt: string;
  registerNumber: string;
  vatId: string;
  taxNumber: string;
  approvalAuthority: string;
  approvalNumber: string;
  insuranceNote: string;
  bankName: string;
  iban: string;
  bic: string;
};

export const providerSettings = pgTable('provider_settings', {
  id: integer('id').primaryKey().default(1),
  data: jsonb('data').$type<ProviderSettingsData>().notNull(),
  updatedAt: updatedAt(),
});

/** Recent application errors for the system status page. */
export const errorEvents = pgTable(
  'error_events',
  {
    id: serial('id').primaryKey(),
    message: text('message').notNull(),
    context: jsonb('context').$type<Record<string, unknown>>(),
    createdAt: createdAt(),
  },
  (t) => [index('error_events_created_idx').on(t.createdAt)],
);

/** Heartbeats of background parts: worker, backup, maintenance jobs. */
export const systemStatus = pgTable('system_status', {
  key: text('key').primaryKey(),
  data: jsonb('data').$type<Record<string, unknown>>(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

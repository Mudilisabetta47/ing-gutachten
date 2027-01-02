import { sql } from 'drizzle-orm';
import { airportPages } from '../content/locations';
import { DEFAULT_PRICING, DEFAULT_PROVIDER } from './content/defaults';
import { getDb } from './db';
import {
  airports,
  companies,
  companyMembers,
  complianceRules,
  costCenters,
  discountCodes,
  drivers,
  extras,
  passengers,
  pricingSettings,
  providerSettings,
  serviceAreas,
  shifts,
  users,
  vehicleClasses,
  vehicles,
} from './db/schema';
import { encrypt, hashPassword, randomToken } from './security/crypto';

/** The classes offered at launch; everything about them is editable in the admin area. */
const classes: (typeof vehicleClasses.$inferInsert)[] = [
  { code: 'business', name: { de: 'Business Class', en: 'Business Class' }, description: { de: 'Limousine der oberen Mittelklasse mit Platz zum Arbeiten auf der Fahrt.', en: 'Executive saloon with room to work on the way.' }, examples: 'Audi A6, BMW 5er, Mercedes-Benz E-Klasse', maxPassengers: 3, maxLuggage: 3, sortOrder: 1, tier: 2 },
  { code: 'first', name: { de: 'First Class', en: 'First Class' }, description: { de: 'Oberklasse-Limousine mit viel Beinfreiheit – für Gäste, bei denen jeder Eindruck zählt.', en: 'Flagship saloon with generous legroom, for guests where every impression counts.' }, examples: 'Audi A8, Mercedes-Benz S-Klasse, BMW 7er', maxPassengers: 3, maxLuggage: 3, sortOrder: 2, tier: 4 },
  { code: 'business_van', name: { de: 'Business Van', en: 'Business Van' }, description: { de: 'Geräumiger Van für Teams, Familien und viel Gepäck.', en: 'Spacious van for teams, families and plenty of luggage.' }, examples: 'Mercedes-Benz V-Klasse', maxPassengers: 7, maxLuggage: 7, sortOrder: 3, tier: 2 },
  { code: 'premium_shuttle', name: { de: 'Premium Shuttle', en: 'Premium shuttle' }, description: { de: 'Komfort-Shuttle für bis zu acht Fahrgäste – zwischen Flughafen, Hotel und Veranstaltungsort.', en: 'Comfort shuttle for up to eight passengers between airport, hotel and venue.' }, examples: '', maxPassengers: 8, maxLuggage: 8, sortOrder: 4, tier: 2 },
  { code: 'group', name: { de: 'Gruppentransfer', en: 'Group transfer' }, description: { de: 'Für größere Gruppen planen wir mehrere Fahrzeuge oder Kleinbusse – Sie erhalten ein festes Angebot.', en: 'For larger groups we plan several vehicles or minibuses and send you a fixed quote.' }, examples: '', maxPassengers: 60, maxLuggage: 80, sortOrder: 5, tier: 2, onRequestOnly: true },
  { code: 'vip_van', name: { de: 'VIP & Event', en: 'VIP & events' }, description: { de: 'Gehobene Ausstattung und Sichtschutz für VIP-Gäste, Delegationen und Veranstaltungen.', en: 'Upgraded interior and privacy glazing for VIP guests, delegations and events.' }, examples: 'Mercedes-Benz V-Klasse (gehobene Ausstattung)', maxPassengers: 6, maxLuggage: 6, sortOrder: 6, tier: 4 },
  { code: 'economy', name: { de: 'Economy Class', en: 'Economy Class' }, description: { de: 'Solide und komfortabel für Alltagsfahrten und kurze Transfers.', en: 'Comfortable and dependable for everyday rides and short transfers.' }, examples: 'Audi A4, Mercedes-Benz E-Klasse', maxPassengers: 3, maxLuggage: 2, sortOrder: 7, tier: 1, active: false },
];

/** Demo tariffs: surcharges stay off, a round trip gets a small reduction. */
const DEMO_PRICING = { ...DEFAULT_PRICING, returnDiscountPercent: 5, minLeadTimeMinutes: 120 };

export async function seedBase() {
  const db = getDb();
  await db.insert(vehicleClasses).values(classes).onConflictDoNothing();
  await db
    .insert(extras)
    .values([
      { code: 'child_seat', name: { de: 'Kindersitz', en: 'Child seat' }, maxQuantity: 3, sortOrder: 1 },
      { code: 'meet_greet', name: { de: 'Meet & Greet mit Namensschild', en: 'Meet & greet with name sign' }, sortOrder: 2 },
      { code: 'special_luggage', name: { de: 'Sondergepäck', en: 'Special luggage' }, maxQuantity: 5, sortOrder: 3 },
    ])
    .onConflictDoNothing();
  await db
    .insert(airports)
    .values(airportPages.map((a) => ({ iata: a.iata, name: a.name.de, lat: a.lat, lng: a.lng })))
    .onConflictDoNothing();
  await db.insert(pricingSettings).values({ id: 1, data: DEFAULT_PRICING }).onConflictDoNothing();
  await db.insert(providerSettings).values({ id: 1, data: DEFAULT_PROVIDER }).onConflictDoNothing();

  const [{ count: areaCount }] = (await db.select({ count: sql<number>`count(*)::int` }).from(serviceAreas)) as [{ count: number }];
  if (!areaCount) {
    await db.insert(serviceAreas).values([{ name: 'Norddeutschland', lat: 53.0793, lng: 8.8017, radiusKm: 260 }]);
  }
  const [{ count: ruleCount }] = (await db.select({ count: sql<number>`count(*)::int` }).from(complianceRules)) as [{ count: number }];
  if (!ruleCount) {
    await db.insert(complianceRules).values([
      { name: 'Gültiger Führerschein', subject: 'driver', requirement: 'license_valid', severity: 'block' },
      { name: 'Fahrerlaubnis zur Fahrgastbeförderung', subject: 'driver', requirement: 'passenger_permit_valid', severity: 'block' },
      { name: 'Ärztliche Eignung', subject: 'driver', requirement: 'medical_check_valid', severity: 'warn' },
      { name: 'Versicherungsnachweis', subject: 'vehicle', requirement: 'insurance_valid', severity: 'block' },
      { name: 'Hauptuntersuchung (HU)', subject: 'vehicle', requirement: 'inspection_valid', severity: 'block' },
      { name: 'Wartung fällig', subject: 'vehicle', requirement: 'service_not_due', severity: 'warn' },
    ]);
  }
}

/** Obviously fictitious TEST data for development and automated tests. */
export async function seedDemo() {
  const db = getDb();
  // Demo environments show exactly the current class catalogue.
  for (const { code, ...values } of classes) {
    await db.update(vehicleClasses).set({ onRequestOnly: false, active: true, ...values }).where(sql`${vehicleClasses.code} = ${code}`);
  }
  const rates: Record<string, [number, number, number, number, number, number, number]> = {
    // base, per km, per hour, per day, minimum, deadhead/km, waiting/min (cents) – TEST VALUES
    economy: [800, 190, 4500, 38000, 2900, 60, 60],
    business: [1200, 230, 5500, 46000, 4500, 80, 70],
    first: [2500, 340, 9500, 79000, 8900, 120, 120],
    business_van: [1500, 260, 6500, 54000, 5500, 90, 80],
    premium_shuttle: [1800, 290, 7000, 58000, 6500, 100, 90],
    vip_van: [2500, 310, 8500, 71000, 7900, 110, 100],
  };
  for (const [code, [base, km, hour, day, min, deadhead, wait]] of Object.entries(rates)) {
    await db
      .update(vehicleClasses)
      .set({ basePriceCents: base, perKmCents: km, perHourCents: hour, perDayCents: day, minFareCents: min, deadheadPerKmCents: deadhead, waitingPerMinuteCents: wait })
      .where(sql`${vehicleClasses.code} = ${code}`);
  }
  await db.update(extras).set({ priceCents: 1000 }).where(sql`${extras.code} = 'child_seat'`);
  await db.update(extras).set({ priceCents: 1500 }).where(sql`${extras.code} = 'meet_greet'`);
  await db.update(extras).set({ priceCents: 1200 }).where(sql`${extras.code} = 'special_luggage'`);
  await db.update(airports).set({ pickupFeeCents: 500, parkingFeeCents: 600 }).where(sql`${airports.iata} in ('BRE','HAM','HAJ')`);
  await db
    .insert(pricingSettings)
    .values({ id: 1, data: DEMO_PRICING })
    .onConflictDoUpdate({ target: pricingSettings.id, set: { data: DEMO_PRICING } });
  await db
    .insert(discountCodes)
    .values([
      { code: 'TEST10', kind: 'percent', value: 10 },
      { code: 'TEST-GUTSCHEIN-50', kind: 'voucher', value: 5000, balanceCents: 5000, note: 'TEST' },
    ])
    .onConflictDoNothing();

  // Never a fixed password in the source: taken from the environment or generated.
  const password = process.env.DEMO_PASSWORD || `Test-${randomToken(9)}-7`;
  const passwordHash = await hashPassword(password);
  let created = 0;
  const person = async (email: string, role: 'admin' | 'dispatcher' | 'driver' | 'customer' | 'business', firstName: string, lastName: string) => {
    const [existing] = await db.select().from(users).where(sql`lower(${users.email}) = ${email}`);
    if (existing) return existing;
    created++;
    const [row] = await db.insert(users).values({ email, role, firstName, lastName, passwordHash, emailVerifiedAt: new Date(), phone: '+49 000 0000000' }).returning();
    return row!;
  };
  await person('admin@test.go-shuttle.invalid', 'admin', 'Test', 'Admin');
  await person('dispo@test.go-shuttle.invalid', 'dispatcher', 'Test', 'Disposition');
  await person('kunde@test.go-shuttle.invalid', 'customer', 'Test', 'Kundin');
  const owner = await person('firma@test.go-shuttle.invalid', 'business', 'Test', 'Firmenkonto');
  const traveller = await person('mitarbeiter@test.go-shuttle.invalid', 'business', 'Test', 'Reisende');

  const allClasses = await db.select().from(vehicleClasses);
  const classId = (code: string) => allClasses.find((c) => c.code === code)!.id;
  const fleet = [
    { plate: 'TEST-GS 101', manufacturer: 'Audi', model: 'A6', seats: 3, luggageCapacity: 3, vehicleClassId: classId('business') },
    { plate: 'TEST-GS 102', manufacturer: 'Audi', model: 'A8', seats: 3, luggageCapacity: 3, vehicleClassId: classId('first') },
    { plate: 'TEST-GS 103', manufacturer: 'Mercedes-Benz', model: 'V-Klasse', seats: 7, luggageCapacity: 7, vehicleClassId: classId('business_van') },
    { plate: 'TEST-GS 104', manufacturer: 'BMW', model: '5er', seats: 3, luggageCapacity: 3, vehicleClassId: classId('business') },
  ];
  await db
    .insert(vehicles)
    .values(fleet.map((v) => ({ ...v, odometerKm: 25000, insuranceValidUntil: '2030-12-31', inspectionValidUntil: '2030-12-31', nextServiceAt: '2030-12-31' })))
    .onConflictDoNothing();
  const vehicleRows = await db.select().from(vehicles);

  const driverUsers = [
    await person('fahrer@test.go-shuttle.invalid', 'driver', 'Test', 'Fahrer'),
    await person('fahrerin@test.go-shuttle.invalid', 'driver', 'Mara', 'Test'),
    await person('fahrer3@test.go-shuttle.invalid', 'driver', 'Deniz', 'Test'),
  ];
  for (const [i, u] of driverUsers.entries()) {
    await db
      .insert(drivers)
      .values({ userId: u.id, employeeNumber: `T-${100 + i}`, licenseNumberEnc: encrypt(`TEST-LICENSE-${i}`), licenseValidUntil: '2030-12-31', passengerPermitValidUntil: '2030-12-31', medicalCheckValidUntil: '2030-12-31' })
      .onConflictDoNothing();
  }
  const driverRows = await db.select().from(drivers);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const [{ count: shiftCount }] = (await db.select({ count: sql<number>`count(*)::int` }).from(shifts)) as [{ count: number }];
  if (!shiftCount) {
    const rows = [];
    for (let day = 0; day < 14; day++) {
      for (const [i, d] of driverRows.entries()) {
        const start = new Date(today.getTime() + day * 86_400_000 + (5 + i * 2) * 3_600_000);
        rows.push({ driverId: d.id, vehicleId: vehicleRows[i % vehicleRows.length]!.id, startsAt: start, endsAt: new Date(start.getTime() + 11 * 3_600_000) });
      }
    }
    await db.insert(shifts).values(rows);
  }

  const [existingCompany] = await db.select().from(companies).where(sql`${companies.name} = 'TEST Beispiel GmbH'`);
  if (!existingCompany) {
    const [company] = await db
      .insert(companies)
      .values({ name: 'TEST Beispiel GmbH', status: 'active', billingEmail: owner.email, invoiceEnabled: true, creditLimitCents: 500_000, discountPercent: 5, approvalThresholdCents: 20_000, address: { street: 'Teststraße 1', zip: '00000', city: 'Teststadt', country: 'DE' } })
      .returning();
    const [center] = await db.insert(costCenters).values({ companyId: company!.id, code: 'VERTRIEB', name: 'Vertrieb' }).returning();
    await db.insert(companyMembers).values([
      { companyId: company!.id, userId: owner.id, role: 'owner' },
      { companyId: company!.id, userId: traveller.id, role: 'traveller', requiresApproval: true, costCenterId: center!.id },
    ]);
    await db.insert(passengers).values({ companyId: company!.id, firstName: 'Gast', lastName: 'Testperson', phone: '+49 000 1111111', costCenterId: center!.id });
  }

  const logins = [
    ['Admin', 'admin'],
    ['Disposition', 'dispo'],
    ['Fahrer', 'fahrer'],
    ['Privatkunde', 'kunde'],
    ['Firma (Inhaber)', 'firma'],
    ['Firma (Reisende)', 'mitarbeiter'],
  ] as const;
  // Accounts that existed before keep their earlier password.
  return { password: created ? password : null, logins: logins.map(([role, name]) => ({ role, email: `${name}@test.go-shuttle.invalid` })) };
}

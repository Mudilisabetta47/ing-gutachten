import { and, eq, gt, sql } from 'drizzle-orm';
import type { QuoteRequest } from '@/shared/booking-schema';
import { berlinToUtc } from '@/shared/time';
import { getActiveExtras, getPricingSettings, getVehicleClasses } from '../content/queries';
import { getDb } from '../db';
import {
  airports,
  companies,
  companyRates,
  customHolidays,
  discountCodes,
  fixedRoutes,
  quotes,
  regionalRates,
  serviceAreas,
  type ClassPrice,
  type GeoPoint,
  type QuoteRequestData,
  type StoredRoute,
} from '../db/schema';
import { inServiceArea } from '../geo';
import { badRequest, notFound } from '../http/errors';
import { mapsProvider } from '../maps';
import { reportError } from '../monitoring';
import { priceClass, type Discount, type PricingContext, type Trip } from '../pricing/engine';
import type { Actor } from './context';

/**
 * Never trust client coordinates: addresses are resolved again through the
 * provider, so a manipulated request cannot shorten the priced distance.
 */
export async function resolvePoint(point: GeoPoint): Promise<GeoPoint> {
  const provider = mapsProvider();
  if (!provider) return point; // without a provider nothing is priced automatically
  try {
    const verified = await provider.resolve(point, 'de');
    if (verified) return verified;
  } catch (error) {
    reportError(error, { where: 'maps.resolve' });
    return point;
  }
  throw badRequest('invalid_address');
}

export function validateTimes(request: Pick<QuoteRequest, 'tripType' | 'pickupAt' | 'returnAt' | 'dropoff' | 'durationHours'>, now = new Date()) {
  const pickupAt = berlinToUtc(request.pickupAt);
  if (Number.isNaN(pickupAt.getTime())) throw badRequest('invalid_request');
  if (pickupAt.getTime() < now.getTime()) throw badRequest('past_date');
  let returnAt: Date | null = null;
  if (request.tripType === 'return') {
    if (!request.returnAt) throw badRequest('invalid_request');
    returnAt = berlinToUtc(request.returnAt);
    if (returnAt.getTime() <= pickupAt.getTime()) throw badRequest('return_before_pickup');
  }
  if (request.tripType !== 'hourly' && !request.dropoff) throw badRequest('missing_dropoff');
  if (request.tripType === 'hourly' && !request.durationHours) throw badRequest('missing_duration');
  return { pickupAt, returnAt };
}

export type Voucher = { id: string; code: string; balanceCents: number };

/** A code is either a price reduction or a voucher (a means of payment). */
async function loadCode(code: string | null, companyId: string | null, now = new Date()): Promise<{ discount: (Discount & { id: string }) | null; voucher: Voucher | null }> {
  if (!code) return { discount: null, voucher: null };
  const [row] = await getDb()
    .select()
    .from(discountCodes)
    .where(and(sql`upper(${discountCodes.code}) = ${code.toUpperCase()}`, eq(discountCodes.active, true)));
  const valid =
    row &&
    (!row.validFrom || row.validFrom <= now) &&
    (!row.validUntil || row.validUntil >= now) &&
    (row.maxUses == null || row.usedCount < row.maxUses) &&
    (!row.companyId || row.companyId === companyId) &&
    (row.kind !== 'voucher' || (row.balanceCents ?? 0) > 0);
  if (!valid) throw badRequest('invalid_discount');
  if (row.kind === 'voucher') return { discount: null, voucher: { id: row.id, code: row.code, balanceCents: row.balanceCents! } };
  return { discount: { id: row.id, code: row.code, kind: row.kind, value: row.value, minGrossCents: row.minGrossCents }, voucher: null };
}

type PriceInput = {
  request: QuoteRequestData;
  route: StoredRoute | null;
  returnRoute: StoredRoute | null;
  serviceAreaOk: boolean;
  companyId: string | null;
  /** The booking's own discount when re-pricing a change, even if it is used up by now. */
  keepDiscountId?: string | null;
};

/** Prices all active classes for a stored route. Used for quoting and re-validation. */
export async function calculatePrices(input: PriceInput): Promise<{ prices: ClassPrice[]; discountId: string | null; voucher: Voucher | null }> {
  const db = getDb();
  const { request, companyId } = input;
  const [settings, classes, extraRows, airportRows, routeRows, holidayRows, company, rateRows, code, regions] = await Promise.all([
    getPricingSettings(),
    getVehicleClasses(),
    getActiveExtras(),
    db.select().from(airports).where(eq(airports.active, true)),
    db.select().from(fixedRoutes).where(eq(fixedRoutes.active, true)),
    db.select().from(customHolidays),
    companyId ? db.select().from(companies).where(eq(companies.id, companyId)).then((r) => r[0] ?? null) : Promise.resolve(null),
    companyId ? db.select().from(companyRates).where(eq(companyRates.companyId, companyId)) : Promise.resolve([]),
    loadCode(request.discountCode, companyId),
    db.select().from(regionalRates).where(eq(regionalRates.active, true)),
  ]);
  let { discount } = code;
  const { voucher } = code;
  if (input.keepDiscountId) {
    const [kept] = await db.select().from(discountCodes).where(eq(discountCodes.id, input.keepDiscountId));
    if (kept && kept.kind !== 'voucher') discount = { id: kept.id, code: kept.code, kind: kept.kind, value: kept.value, minGrossCents: kept.minGrossCents };
  }

  const pickupAt = new Date(request.pickupAt);
  const legs: Trip['legs'] = [
    { pickup: request.pickup, dropoff: request.dropoff, pickupAt, distanceM: input.route?.distanceM ?? null, hasStops: request.stops.length > 0 },
  ];
  if (request.tripType === 'return' && request.returnAt && request.dropoff) {
    legs.push({ pickup: request.dropoff, dropoff: request.pickup, pickupAt: new Date(request.returnAt), distanceM: input.returnRoute?.distanceM ?? null, hasStops: request.stops.length > 0 });
  }

  const shortNotice = pickupAt.getTime() - Date.now() < settings.minLeadTimeMinutes * 60_000;
  const trip: Trip = {
    tripType: request.tripType,
    legs,
    durationHours: request.durationHours,
    passengers: request.passengers,
    luggage: request.luggage,
    extras: request.extras.flatMap((e) => {
      const def = extraRows.find((x) => x.code === e.code);
      return def && e.quantity > 0 ? [{ code: def.code, name: def.name, quantity: Math.min(e.quantity, def.maxQuantity), unitCents: def.priceCents }] : [];
    }),
    extraWaitingMinutes: request.extraWaitingMinutes,
    onRequest: !input.serviceAreaOk ? 'outside_area' : shortNotice ? 'short_notice' : request.tripType !== 'hourly' && !input.route ? 'no_route' : null,
  };

  const ctx: PricingContext = {
    settings,
    airports: airportRows,
    fixedRoutes: routeRows,
    customHolidays: new Set(holidayRows.map((h) => h.day)),
    companyId,
    companyDiscountPercent: company?.status === 'active' ? company.discountPercent : 0,
    companyRates: new Map(rateRows.map((r) => [r.vehicleClassId, r])),
    regionalRates: regions,
    discount,
  };
  return { prices: classes.map((c) => priceClass(c, trip, ctx)), discountId: discount?.id ?? null, voucher };
}

/** A ride that starts or ends in the service area counts as inside it. */
export async function serviceAreaFor(pickup: GeoPoint, dropoff: GeoPoint | null) {
  const areas = await getDb().select().from(serviceAreas).where(eq(serviceAreas.active, true));
  return inServiceArea(pickup, areas) || Boolean(dropoff && inServiceArea(dropoff, areas));
}

export async function createQuote(request: QuoteRequest, actor: Actor) {
  const { pickupAt, returnAt } = validateTimes(request);
  const provider = mapsProvider();

  const pickup = await resolvePoint(request.pickup);
  const dropoff = request.tripType === 'hourly' || !request.dropoff ? null : await resolvePoint(request.dropoff);
  const stops = request.tripType === 'hourly' ? [] : await Promise.all(request.stops.map(resolvePoint));

  let route: StoredRoute | null = null;
  let returnRoute: StoredRoute | null = null;
  if (provider && dropoff) {
    try {
      route = await provider.route([pickup, ...stops, dropoff], pickupAt);
      if (returnAt) returnRoute = await provider.route([dropoff, ...[...stops].reverse(), pickup], returnAt);
    } catch (error) {
      reportError(error, { where: 'maps.route' });
    }
  }

  const serviceAreaOk = await serviceAreaFor(pickup, dropoff);

  const data: QuoteRequestData = {
    tripType: request.tripType,
    pickup,
    dropoff,
    stops,
    pickupAt: pickupAt.toISOString(),
    returnAt: returnAt?.toISOString() ?? null,
    durationHours: request.tripType === 'hourly' ? request.durationHours : null,
    passengers: request.passengers,
    luggage: request.luggage,
    extras: request.extras.filter((e) => e.quantity > 0),
    extraWaitingMinutes: request.extraWaitingMinutes,
    discountCode: request.discountCode || null,
  };

  const companyId = actor.company?.status === 'active' ? actor.company.id : null;
  const { prices, voucher } = await calculatePrices({ request: data, route, returnRoute, serviceAreaOk, companyId });
  const settings = await getPricingSettings();
  const [quote] = await getDb()
    .insert(quotes)
    .values({
      request: data,
      route,
      returnRoute,
      prices,
      serviceAreaOk,
      companyId,
      userId: actor.userId,
      expiresAt: new Date(Date.now() + settings.quoteValidityMinutes * 60_000),
    })
    .returning();
  return { ...quote!, voucher: voucher ? { code: voucher.code, balanceCents: voucher.balanceCents } : null };
}

export async function loadValidQuote(id: string, actor: Actor) {
  const companyId = actor.company?.status === 'active' ? actor.company.id : null;
  const [quote] = await getDb().select().from(quotes).where(and(eq(quotes.id, id), gt(quotes.expiresAt, new Date())));
  if (!quote) throw badRequest('quote_expired');
  // A quote with company conditions may only be used by that company.
  if (quote.companyId && quote.companyId !== companyId) throw notFound();
  return quote;
}

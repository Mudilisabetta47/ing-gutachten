/**
 * Pricing engine. Pure and deterministic: every input is passed in, nothing is
 * read from the database or the clock. All configured prices are gross (incl.
 * VAT) in cents.
 */
import type { ClassPrice, GeoPoint, PriceLine, PricingSettingsData } from '../db/schema';
import { estimateRoadKm, withinRadius } from '../geo';
import { berlinParts } from '@/shared/time';
import { splitGross } from '@/shared/money';
import { germanHolidays } from './holidays';

export type ClassRates = {
  id: string;
  code: string;
  maxPassengers: number;
  maxLuggage: number;
  basePriceCents: number | null;
  perKmCents: number | null;
  perHourCents: number | null;
  minFareCents: number | null;
  deadheadPerKmCents: number | null;
  waitingPerMinuteCents: number | null;
  perDayCents?: number | null;
  onRequestOnly?: boolean;
};

export type RateOverride = Partial<Pick<ClassRates, 'basePriceCents' | 'perKmCents' | 'perHourCents' | 'perDayCents' | 'minFareCents'>>;

export type RegionalRate = RateOverride & { name: string; lat: number; lng: number; radiusKm: number; vehicleClassId: string };

export type AirportFee = { iata: string; lat: number; lng: number; radiusKm: number; pickupFeeCents: number; dropoffFeeCents: number; parkingFeeCents: number };

export type FixedRoute = {
  fromLat: number;
  fromLng: number;
  fromRadiusKm: number;
  toLat: number;
  toLng: number;
  toRadiusKm: number;
  vehicleClassId: string;
  companyId: string | null;
  priceCents: number;
  bidirectional: boolean;
};

export type Discount = { code: string; kind: 'percent' | 'amount'; value: number; minGrossCents: number };

export type PricingContext = {
  settings: PricingSettingsData;
  airports: AirportFee[];
  fixedRoutes: FixedRoute[];
  customHolidays: Set<string>;
  companyId: string | null;
  companyDiscountPercent: number;
  companyRates: Map<string, RateOverride>;
  regionalRates?: RegionalRate[];
  discount: Discount | null;
};

export type Leg = { pickup: GeoPoint; dropoff: GeoPoint | null; pickupAt: Date; distanceM: number | null; hasStops: boolean };

export type Trip = {
  tripType: 'one_way' | 'return' | 'hourly';
  legs: Leg[];
  durationHours: number | null;
  passengers: number;
  luggage: number;
  extras: { code: string; name: { de: string; en: string }; quantity: number; unitCents: number }[];
  extraWaitingMinutes: number;
  /** Reasons known before pricing, e.g. outside the service area. */
  onRequest: string | null;
};

const line = (code: string, de: string, en: string, amountCents: number): PriceLine => ({ code, label: { de, en }, amountCents: Math.round(amountCents) });

export function isNight(time: string, start: string, end: string) {
  if (start === end) return false;
  return start < end ? time >= start && time < end : time >= start || time < end;
}

export function surchargePercent(pickupAt: Date, settings: PricingSettingsData, customHolidays: Set<string>) {
  const { isoDate, time, weekday } = berlinParts(pickupAt);
  const holiday = customHolidays.has(isoDate) || germanHolidays(Number(isoDate.slice(0, 4)), settings.holidayRegion).has(isoDate);
  const night = isNight(time, settings.nightStart, settings.nightEnd) ? settings.nightSurchargePercent : 0;
  const weekend = weekday === 0 || weekday === 6 ? settings.weekendSurchargePercent : 0;
  const special = holiday ? settings.holidaySurchargePercent : 0;
  // Holiday and weekend do not stack – the higher one applies; night is added on top.
  return { night, day: Math.max(weekend, special), isHoliday: holiday && special >= weekend };
}

export function findFixedRoute(routes: FixedRoute[], classId: string, companyId: string | null, from: GeoPoint, to: GeoPoint): FixedRoute | null {
  const matches = routes.filter((r) => {
    if (r.vehicleClassId !== classId) return false;
    if (r.companyId && r.companyId !== companyId) return false;
    const a = { lat: r.fromLat, lng: r.fromLng };
    const b = { lat: r.toLat, lng: r.toLng };
    const forward = withinRadius(from, a, r.fromRadiusKm) && withinRadius(to, b, r.toRadiusKm);
    const backward = r.bidirectional && withinRadius(from, b, r.toRadiusKm) && withinRadius(to, a, r.fromRadiusKm);
    return forward || backward;
  });
  // A company-specific price beats the public one, then the cheaper one wins.
  matches.sort((x, y) => Number(Boolean(y.companyId)) - Number(Boolean(x.companyId)) || x.priceCents - y.priceCents);
  return matches[0] ?? null;
}

const set = (override: RateOverride | undefined) => Object.fromEntries(Object.entries(override ?? {}).filter(([k, v]) => v != null && k.endsWith('Cents')));

/** The smallest circle around the pickup wins: a city tariff beats a state tariff. */
export function findRegionalRate(rates: RegionalRate[], classId: string, pickup: GeoPoint): RegionalRate | null {
  const matches = rates.filter((r) => r.vehicleClassId === classId && withinRadius(pickup, r, r.radiusKm));
  return matches.sort((a, b) => a.radiusKm - b.radiusKm)[0] ?? null;
}

export function priceClass(vehicle: ClassRates, trip: Trip, ctx: PricingContext): ClassPrice {
  const s = ctx.settings;
  // Class tariff, overridden by the region of the pickup, overridden by a company contract.
  const region = findRegionalRate(ctx.regionalRates ?? [], vehicle.id, trip.legs[0]!.pickup);
  const rates = { ...vehicle, ...set(region ?? undefined), ...set(ctx.companyRates.get(vehicle.id)) } as ClassRates;
  const tariff = region ? { de: ` · Tarif ${region.name}`, en: ` · ${region.name} tariff` } : { de: '', en: '' };
  const capacityOk = trip.passengers <= vehicle.maxPassengers && trip.luggage <= vehicle.maxLuggage;
  const onRequest = (reason: string): ClassPrice => ({
    vehicleClassId: vehicle.id,
    code: vehicle.code,
    grossCents: null,
    netCents: null,
    vatCents: null,
    vatRatePercent: s.vatRatePercent,
    fixedRoute: false,
    lines: [],
    onRequestReason: reason,
    capacityOk,
  });

  if (trip.onRequest) return onRequest(trip.onRequest);
  if (vehicle.onRequestOnly) return onRequest('on_request_only');

  const lines: PriceLine[] = [];
  let transport = 0; // surcharge- and discount-relevant amount
  let fixedRouteUsed = false;
  const base = rates.basePriceCents ?? 0;
  const approach = (p: GeoPoint) => Math.max(0, estimateRoadKm({ lat: s.baseLat, lng: s.baseLng }, p) - s.deadheadFreeKm);

  if (trip.tripType === 'hourly') {
    const hours = Math.max(trip.durationHours ?? 0, s.hourlyMinimumHours);
    const byHour = rates.perHourCents == null ? null : base + rates.perHourCents * hours;
    let byDay: number | null = null;
    if (rates.perDayCents != null) {
      const days = Math.floor(hours / s.dayRateHours);
      const rest = hours - days * s.dayRateHours;
      // Hours beyond full days never cost more than another day.
      const restCents = rest === 0 ? 0 : Math.min(rates.perHourCents == null ? rates.perDayCents : rest * rates.perHourCents, rates.perDayCents);
      byDay = base + days * rates.perDayCents + restCents;
    }
    if (byHour == null && byDay == null) return onRequest('no_rates');
    const useDay = byDay != null && (byHour == null || byDay < byHour);
    const time = Math.max((useDay ? byDay : byHour)!, rates.minFareCents ?? 0);
    const km = hours * s.hourlyIncludedKmPerHour;
    transport += time;
    lines.push(
      useDay
        ? line('daily', `Tagessatz, ${hours} Stunden inkl. ${km} km${tariff.de}`, `Day rate, ${hours} hours incl. ${km} km${tariff.en}`, time)
        : line('hourly', `${hours} Stunden inkl. ${km} km${tariff.de}`, `${hours} hours incl. ${km} km${tariff.en}`, time),
    );
  } else {
    if (rates.perKmCents == null) return onRequest('no_rates');
    for (const [i, leg] of trip.legs.entries()) {
      if (!leg.dropoff || leg.distanceM == null) return onRequest('no_route');
      if (leg.distanceM / 1000 > s.maxAutoPriceKm) return onRequest('distance');
      const suffix = trip.legs.length > 1 ? (i === 0 ? { de: ' (Hinfahrt)', en: ' (outbound)' } : { de: ' (Rückfahrt)', en: ' (return)' }) : { de: '', en: '' };
      const fixed = leg.hasStops ? null : findFixedRoute(ctx.fixedRoutes, vehicle.id, ctx.companyId, leg.pickup, leg.dropoff);
      if (fixed) {
        fixedRouteUsed = true;
        transport += fixed.priceCents;
        lines.push(line('fixed', `Festpreisstrecke${suffix.de}`, `Fixed-price route${suffix.en}`, fixed.priceCents));
        continue;
      }
      const km = leg.distanceM / 1000;
      let legPrice = base + Math.round(rates.perKmCents * km);
      lines.push(line('distance', `Grundpreis und ${km.toFixed(1).replace('.', ',')} km${suffix.de}${tariff.de}`, `Base fare and ${km.toFixed(1)} km${suffix.en}${tariff.en}`, legPrice));
      if (rates.minFareCents != null && legPrice < rates.minFareCents) {
        lines.push(line('minimum', `Mindestfahrpreis${suffix.de}`, `Minimum fare${suffix.en}`, rates.minFareCents - legPrice));
        legPrice = rates.minFareCents;
      }
      transport += legPrice;
    }
  }

  // Surcharges are calculated per leg on that leg's share of the transport price.
  const perLeg = trip.legs.length > 0 ? transport / trip.legs.length : transport;
  let night = 0;
  let day = 0;
  let holiday = false;
  if (!fixedRouteUsed) {
    for (const leg of trip.legs) {
      const sur = surchargePercent(leg.pickupAt, s, ctx.customHolidays);
      night += (perLeg * sur.night) / 100;
      day += (perLeg * sur.day) / 100;
      holiday ||= sur.isHoliday && sur.day > 0;
    }
  }
  if (night) lines.push(line('night', 'Nachtzuschlag', 'Night surcharge', night));
  if (day) lines.push(holiday ? line('holiday', 'Feiertagszuschlag', 'Holiday surcharge', day) : line('weekend', 'Wochenendzuschlag', 'Weekend surcharge', day));

  // Empty running from and back to the base.
  if (!fixedRouteUsed && rates.deadheadPerKmCents) {
    let km = 0;
    for (const leg of trip.legs) km += approach(leg.pickup) + approach(leg.dropoff ?? leg.pickup);
    if (trip.tripType === 'hourly') km = approach(trip.legs[0]!.pickup) * 2;
    if (km > 0) lines.push(line('deadhead', `Anfahrt/Leerfahrt ${Math.round(km)} km`, `Empty running ${Math.round(km)} km`, km * rates.deadheadPerKmCents));
  }

  // Reductions on the transport price.
  if (trip.tripType === 'return' && s.returnDiscountPercent > 0 && !fixedRouteUsed) {
    lines.push(line('return_discount', 'Vorteil Hin- und Rückfahrt', 'Round trip reduction', -(transport * s.returnDiscountPercent) / 100));
  }
  if (ctx.companyDiscountPercent > 0 && !fixedRouteUsed) {
    lines.push(line('company_discount', 'Geschäftskundenkondition', 'Business customer terms', -(transport * ctx.companyDiscountPercent) / 100));
  }

  // Fees and extras are never discounted by transport reductions.
  if (!fixedRouteUsed) {
    let fees = 0;
    for (const leg of trip.legs) {
      for (const a of ctx.airports) {
        if (withinRadius(leg.pickup, a, a.radiusKm)) fees += a.pickupFeeCents + a.parkingFeeCents;
        if (leg.dropoff && withinRadius(leg.dropoff, a, a.radiusKm)) fees += a.dropoffFeeCents;
      }
    }
    if (fees) lines.push(line('airport', 'Flughafen- und Parkgebühren', 'Airport and parking fees', fees));
  }
  if (trip.extraWaitingMinutes > 0) {
    if (rates.waitingPerMinuteCents == null) return onRequest('no_rates');
    lines.push(line('waiting', `Zusätzliche Wartezeit ${trip.extraWaitingMinutes} Min.`, `Additional waiting ${trip.extraWaitingMinutes} min`, trip.extraWaitingMinutes * rates.waitingPerMinuteCents));
  }
  for (const extra of trip.extras) {
    if (extra.quantity > 0 && extra.unitCents > 0) {
      const qty = extra.quantity > 1 ? `${extra.quantity} × ` : '';
      lines.push(line(`extra_${extra.code}`, `${qty}${extra.name.de}`, `${qty}${extra.name.en}`, extra.quantity * extra.unitCents));
    }
  }

  let gross = lines.reduce((sum, l) => sum + l.amountCents, 0);
  const discount = ctx.discount;
  if (discount && gross >= discount.minGrossCents) {
    const amount = discount.kind === 'percent' ? Math.round((gross * Math.min(discount.value, 100)) / 100) : Math.min(discount.value, gross);
    lines.push(line('discount', `Rabattcode ${discount.code}`, `Discount code ${discount.code}`, -amount));
    gross -= amount;
  }
  gross = Math.max(0, gross);
  const { netCents, vatCents } = splitGross(gross, s.vatRatePercent);
  return {
    vehicleClassId: vehicle.id,
    code: vehicle.code,
    grossCents: gross,
    netCents,
    vatCents,
    vatRatePercent: s.vatRatePercent,
    fixedRoute: fixedRouteUsed,
    lines,
    onRequestReason: null,
    capacityOk,
  };
}

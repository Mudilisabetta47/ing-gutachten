import { describe, expect, it } from 'vitest';
import { DEFAULT_PRICING } from '@/server/content/defaults';
import { isNight, priceClass, type ClassRates, type PricingContext, type Trip } from '@/server/pricing/engine';
import { berlinToUtc } from '@/shared/time';

const bremen = { address: 'Bremen', lat: 53.0793, lng: 8.8017 };
const near = { address: 'Bremen-Nord', lat: 53.16, lng: 8.63 };
const bre = { address: 'BRE', lat: 53.0475, lng: 8.7867 };

const vehicle: ClassRates = {
  id: 'biz', code: 'business', maxPassengers: 3, maxLuggage: 3,
  basePriceCents: 1000, perKmCents: 200, perHourCents: 6000, minFareCents: 3000, deadheadPerKmCents: 100, waitingPerMinuteCents: 50,
};
const settings = { ...DEFAULT_PRICING, nightSurchargePercent: 20, weekendSurchargePercent: 10, holidaySurchargePercent: 25, returnDiscountPercent: 10 };
const ctx = (over: Partial<PricingContext> = {}): PricingContext => ({
  settings, airports: [], fixedRoutes: [], customHolidays: new Set(), companyId: null, companyDiscountPercent: 0, companyRates: new Map(), discount: null, ...over,
});
// 2027-03-10 is an ordinary Wednesday.
const trip = (over: Partial<Trip> = {}, at = '2027-03-10T10:00', distanceM = 20_000): Trip => ({
  tripType: 'one_way',
  legs: [{ pickup: bremen, dropoff: near, pickupAt: berlinToUtc(at), distanceM, hasStops: false }],
  durationHours: null, passengers: 1, luggage: 1, extras: [], extraWaitingMinutes: 0, onRequest: null,
  ...over,
});
const codes = (p: ReturnType<typeof priceClass>) => p.lines.map((l) => l.code);

describe('pricing engine', () => {
  it('charges base fare plus distance and splits VAT', () => {
    const price = priceClass(vehicle, trip(), ctx());
    expect(price.grossCents).toBe(1000 + 20 * 200);
    expect(price.netCents! + price.vatCents!).toBe(price.grossCents);
    expect(price.netCents).toBe(Math.round(5000 / 1.19));
  });

  it('applies the minimum fare as its own line', () => {
    const price = priceClass(vehicle, trip({}, '2027-03-10T10:00', 2000), ctx());
    expect(price.grossCents).toBe(3000);
    expect(codes(price)).toContain('minimum');
  });

  it('adds night surcharge on top of the weekend surcharge', () => {
    const price = priceClass(vehicle, trip({}, '2027-03-13T23:00'), ctx()); // Saturday night
    expect(price.grossCents).toBe(5000 + 1000 + 500);
    expect(codes(price)).toEqual(expect.arrayContaining(['night', 'weekend']));
  });

  it('uses the higher of holiday and weekend surcharge, never both', () => {
    // Reformation Day 2027 falls on a Sunday and is a holiday in Bremen.
    const price = priceClass(vehicle, trip({}, '2027-10-31T12:00'), ctx());
    expect(price.grossCents).toBe(5000 + 1250);
    expect(codes(price)).toContain('holiday');
    expect(codes(price)).not.toContain('weekend');
  });

  it('charges empty running only beyond the free radius', () => {
    const far = trip({ legs: [{ pickup: { address: 'Hamburg', lat: 53.5511, lng: 9.9937 }, dropoff: bremen, pickupAt: berlinToUtc('2027-03-10T10:00'), distanceM: 120_000, hasStops: false }] });
    expect(codes(priceClass(vehicle, far, ctx()))).toContain('deadhead');
    expect(codes(priceClass(vehicle, trip(), ctx()))).not.toContain('deadhead');
  });

  it('adds airport pickup, dropoff and parking fees', () => {
    const airports = [{ iata: 'BRE', lat: bre.lat, lng: bre.lng, radiusKm: 1.5, pickupFeeCents: 500, dropoffFeeCents: 300, parkingFeeCents: 700 }];
    const dropoff = trip({ legs: [{ pickup: near, dropoff: bre, pickupAt: berlinToUtc('2027-03-10T10:00'), distanceM: 20_000, hasStops: false }] });
    const pickup = trip({ legs: [{ pickup: bre, dropoff: near, pickupAt: berlinToUtc('2027-03-10T10:00'), distanceM: 20_000, hasStops: false }] });
    expect(priceClass(vehicle, dropoff, ctx({ airports })).grossCents).toBe(5300);
    expect(priceClass(vehicle, pickup, ctx({ airports })).grossCents).toBe(6200);
  });

  it('prefers a fixed-price route, company-specific before public', () => {
    const route = { fromLat: bremen.lat, fromLng: bremen.lng, fromRadiusKm: 2, toLat: near.lat, toLng: near.lng, toRadiusKm: 2, vehicleClassId: 'biz', bidirectional: true };
    const fixedRoutes = [{ ...route, companyId: null, priceCents: 4200 }, { ...route, companyId: 'acme', priceCents: 3900 }];
    expect(priceClass(vehicle, trip(), ctx({ fixedRoutes })).grossCents).toBe(4200);
    expect(priceClass(vehicle, trip(), ctx({ fixedRoutes, companyId: 'acme' })).grossCents).toBe(3900);
  });

  it('applies return, company and code reductions', () => {
    const at = berlinToUtc('2027-03-10T10:00');
    const both = trip({
      tripType: 'return',
      legs: [
        { pickup: bremen, dropoff: near, pickupAt: at, distanceM: 20_000, hasStops: false },
        { pickup: near, dropoff: bremen, pickupAt: at, distanceM: 20_000, hasStops: false },
      ],
    });
    expect(priceClass(vehicle, both, ctx()).grossCents).toBe(10000 - 1000);
    const company = priceClass(vehicle, trip(), ctx({ companyDiscountPercent: 10, companyRates: new Map([['biz', { perKmCents: 150 }]]) }));
    expect(company.grossCents).toBe(4000 - 400);
    expect(priceClass(vehicle, trip(), ctx({ discount: { code: 'X', kind: 'percent', value: 10, minGrossCents: 0 } })).grossCents).toBe(4500);
    expect(priceClass(vehicle, trip(), ctx({ discount: { code: 'X', kind: 'amount', value: 99_999, minGrossCents: 0 } })).grossCents).toBe(0);
    expect(priceClass(vehicle, trip(), ctx({ discount: { code: 'X', kind: 'amount', value: 500, minGrossCents: 9000 } })).grossCents).toBe(5000);
  });

  it('enforces the minimum duration for hourly bookings', () => {
    const hourly = trip({ tripType: 'hourly', durationHours: 1, legs: [{ pickup: bremen, dropoff: null, pickupAt: berlinToUtc('2027-03-10T10:00'), distanceM: null, hasStops: false }] });
    expect(priceClass(vehicle, hourly, ctx()).grossCents).toBe(1000 + 3 * 6000);
  });

  it('adds extras and waiting time', () => {
    const price = priceClass(vehicle, trip({ extras: [{ code: 'child_seat', name: { de: 'Kindersitz', en: 'Child seat' }, quantity: 2, unitCents: 1000 }], extraWaitingMinutes: 30 }), ctx());
    expect(price.grossCents).toBe(5000 + 2000 + 1500);
  });

  it('returns "on request" instead of guessing', () => {
    expect(priceClass({ ...vehicle, perKmCents: null }, trip(), ctx()).onRequestReason).toBe('no_rates');
    expect(priceClass(vehicle, trip({}, undefined, 900_000), ctx()).onRequestReason).toBe('distance');
    expect(priceClass(vehicle, trip({ onRequest: 'outside_area' }), ctx()).grossCents).toBeNull();
    expect(priceClass(vehicle, trip({ legs: [{ pickup: bremen, dropoff: near, pickupAt: new Date(), distanceM: null, hasStops: false }] }), ctx()).onRequestReason).toBe('no_route');
  });

  it('flags insufficient capacity', () => {
    expect(priceClass(vehicle, trip({ passengers: 4 }), ctx()).capacityOk).toBe(false);
    expect(priceClass(vehicle, trip({ luggage: 4 }), ctx()).capacityOk).toBe(false);
  });

  it('handles night windows that cross midnight', () => {
    expect(isNight('23:30', '22:00', '06:00')).toBe(true);
    expect(isNight('05:59', '22:00', '06:00')).toBe(true);
    expect(isNight('06:00', '22:00', '06:00')).toBe(false);
  });
});

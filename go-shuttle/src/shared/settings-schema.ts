import { z } from 'zod';

const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);
const pct = z.number().min(0).max(200);

export const pricingSettingsSchema = z.object({
  currency: z.literal('EUR'),
  vatRatePercent: z.number().min(0).max(30),
  nightStart: time,
  nightEnd: time,
  nightSurchargePercent: pct,
  weekendSurchargePercent: pct,
  holidaySurchargePercent: pct,
  holidayRegion: z.enum(['BW', 'BY', 'BE', 'BB', 'HB', 'HH', 'HE', 'MV', 'NI', 'NW', 'RP', 'SL', 'SN', 'ST', 'SH', 'TH']),
  returnDiscountPercent: z.number().min(0).max(50),
  hourlyMinimumHours: z.number().int().min(1).max(12),
  hourlyIncludedKmPerHour: z.number().int().min(0).max(200),
  freeWaitingMinutes: z.number().int().min(0).max(240),
  freeWaitingMinutesAirport: z.number().int().min(0).max(240),
  minLeadTimeMinutes: z.number().int().min(0).max(20_000),
  maxAutoPriceKm: z.number().int().min(10).max(3000),
  deadheadFreeKm: z.number().int().min(0).max(500),
  baseLat: z.number().min(47).max(56),
  baseLng: z.number().min(5).max(16),
  baseLabel: z.string().trim().min(1).max(80),
  freeCancellationHours: z.number().int().min(0).max(720),
  lateCancellationFeePercent: z.number().min(0).max(100),
  quoteValidityMinutes: z.number().int().min(5).max(1440),
  dayRateHours: z.number().int().min(6).max(24),
  waitingBilling: z.enum(['review', 'automatic']),
});

const s = z.string().trim().max(400);
export const providerSchema = z.object({
  legalName: s, brandName: s, street: s, zip: s, city: s, country: s, phone: s, email: s, managingDirector: s, registerCourt: s,
  registerNumber: s, vatId: s, taxNumber: s, approvalAuthority: s, approvalNumber: s, insuranceNote: s, bankName: s, iban: s, bic: s,
});

export const contentSchema = z.object({
  slug: z.enum(['imprint', 'privacy', 'terms', 'carriage', 'cancellation', 'provider', 'licensing']),
  locale: z.enum(['de', 'en']),
  title: z.string().trim().min(2).max(160),
  body: z.string().max(60_000),
});

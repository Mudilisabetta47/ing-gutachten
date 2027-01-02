/**
 * Structural defaults. Company facts are clearly marked placeholders; no rate
 * is preset, so prices are "on request" until an administrator configures them.
 */
import type { PricingSettingsData, ProviderSettingsData } from '../db/schema';

export const DEFAULT_PROVIDER: ProviderSettingsData = {
  legalName: '[FIRMENNAME / RECHTSFORM]',
  brandName: 'GO-SHUTTLE',
  street: '[STRASSE HAUSNUMMER]',
  zip: '[PLZ]',
  city: '[ORT]',
  country: 'Deutschland',
  phone: '[TELEFONNUMMER]',
  email: '[KONTAKT-E-MAIL]',
  managingDirector: '[GESCHÄFTSFÜHRUNG]',
  registerCourt: '[REGISTERGERICHT]',
  registerNumber: '[REGISTERNUMMER]',
  vatId: '[UST-IDNR]',
  taxNumber: '[STEUERNUMMER]',
  approvalAuthority: '[GENEHMIGUNGSBEHÖRDE]',
  approvalNumber: '[GENEHMIGUNGSNUMMER]',
  insuranceNote: '[ANGABEN ZUR VERSICHERUNG]',
  bankName: '[BANK]',
  iban: '[IBAN]',
  bic: '[BIC]',
};

export const DEFAULT_PRICING: PricingSettingsData = {
  currency: 'EUR',
  vatRatePercent: 19,
  nightStart: '22:00',
  nightEnd: '06:00',
  nightSurchargePercent: 0,
  weekendSurchargePercent: 0,
  holidaySurchargePercent: 0,
  holidayRegion: 'HB',
  returnDiscountPercent: 0,
  hourlyMinimumHours: 3,
  hourlyIncludedKmPerHour: 30,
  freeWaitingMinutes: 15,
  freeWaitingMinutesAirport: 45,
  minLeadTimeMinutes: 240,
  maxAutoPriceKm: 450,
  deadheadFreeKm: 25,
  baseLat: 53.0793,
  baseLng: 8.8017,
  baseLabel: 'Bremen',
  freeCancellationHours: 24,
  lateCancellationFeePercent: 100,
  quoteValidityMinutes: 30,
  dayRateHours: 10,
  waitingBilling: 'review',
};

export const formatMoney = (cents: number, locale: string, currency = 'EUR') =>
  new Intl.NumberFormat(locale === 'de' ? 'de-DE' : 'en-GB', { style: 'currency', currency }).format(cents / 100);

/** Splits a gross amount into net and VAT (rounded to whole cents). */
export function splitGross(grossCents: number, vatRatePercent: number) {
  const netCents = Math.round(grossCents / (1 + vatRatePercent / 100));
  return { netCents, vatCents: grossCents - netCents };
}

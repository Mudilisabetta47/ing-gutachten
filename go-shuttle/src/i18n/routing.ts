import { defineRouting } from 'next-intl/routing';
import { defaultLocale, locales } from './config';

const same = <T extends string>(path: T) => path;

export const pathnames = {
  '/': same('/'),
  '/services': { de: '/leistungen', en: '/services' },
  '/services/[slug]': { de: '/leistungen/[slug]', en: '/services/[slug]' },
  '/fleet': { de: '/fahrzeuge', en: '/fleet' },
  '/locations': { de: '/standorte', en: '/locations' },
  '/locations/[city]': { de: '/chauffeurservice/[city]', en: '/chauffeur-service/[city]' },
  '/airport-transfers': { de: '/flughafentransfer', en: '/airport-transfer' },
  '/airport-transfers/[code]': { de: '/flughafentransfer/[code]', en: '/airport-transfer/[code]' },
  '/business-travel': { de: '/geschaeftskunden', en: '/business-travel' },
  '/booking': { de: '/buchen', en: '/book' },
  '/booking/[reference]': { de: '/buchung/[reference]', en: '/booking/[reference]' },
  '/faq': same('/faq'),
  '/contact': { de: '/kontakt', en: '/contact' },
  '/imprint': { de: '/impressum', en: '/imprint' },
  '/privacy': { de: '/datenschutz', en: '/privacy' },
  '/terms': { de: '/agb', en: '/terms' },
  '/carriage': { de: '/befoerderungsbedingungen', en: '/conditions-of-carriage' },
  '/cancellation': { de: '/stornierungsbedingungen', en: '/cancellation-policy' },
  '/cookies': same('/cookies'),
  '/provider': { de: '/anbieterinformationen', en: '/provider-information' },
  '/licensing': { de: '/genehmigungen-versicherung', en: '/licensing-insurance' },
  '/track/[token]': same('/track/[token]'),

  '/auth/login': same('/auth/login'),
  '/auth/register': same('/auth/register'),
  '/auth/register-business': same('/auth/register-business'),
  '/auth/forgot': same('/auth/forgot'),
  '/auth/reset': same('/auth/reset'),
  '/auth/verify': same('/auth/verify'),
  '/auth/two-factor': same('/auth/two-factor'),

  '/account': same('/account'),
  '/account/bookings': same('/account/bookings'),
  '/account/bookings/[reference]': same('/account/bookings/[reference]'),
  '/account/invoices': same('/account/invoices'),
  '/account/addresses': same('/account/addresses'),
  '/account/payment': same('/account/payment'),
  '/account/support': same('/account/support'),
  '/account/profile': same('/account/profile'),

  '/business': same('/business'),
  '/business/book': same('/business/book'),
  '/business/bookings': same('/business/bookings'),
  '/business/bookings/[reference]': same('/business/bookings/[reference]'),
  '/business/approvals': same('/business/approvals'),
  '/business/team': same('/business/team'),
  '/business/invoices': same('/business/invoices'),
  '/business/reports': same('/business/reports'),
  '/business/api': same('/business/api'),

  '/ops': same('/ops'),
  '/ops/dispatch': same('/ops/dispatch'),
  '/ops/bookings': same('/ops/bookings'),
  '/ops/bookings/new': same('/ops/bookings/new'),
  '/ops/bookings/[id]': same('/ops/bookings/[id]'),
  '/ops/live': same('/ops/live'),
  '/ops/fleet': same('/ops/fleet'),
  '/ops/drivers': same('/ops/drivers'),
  '/ops/shifts': same('/ops/shifts'),
  '/ops/companies': same('/ops/companies'),
  '/ops/pricing': same('/ops/pricing'),
  '/ops/invoices': same('/ops/invoices'),
  '/ops/support': same('/ops/support'),
  '/ops/content': same('/ops/content'),
  '/ops/users': same('/ops/users'),
  '/ops/audit': same('/ops/audit'),

  '/driver': same('/driver'),
  '/driver/rides/[id]': same('/driver/rides/[id]'),
  '/driver/schedule': same('/driver/schedule'),
  '/driver/vehicle': same('/driver/vehicle'),
  '/driver/chat': same('/driver/chat'),
} as const;

export type Pathname = keyof typeof pathnames;

export const routing = defineRouting({
  locales: [...locales],
  defaultLocale,
  localePrefix: 'as-needed',
  pathnames,
  alternateLinks: false,
});

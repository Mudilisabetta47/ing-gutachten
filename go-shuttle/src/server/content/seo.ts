import type { Metadata } from 'next';
import { getPathname } from '@/i18n/navigation';
import { locales, type Locale } from '@/i18n/config';
import { env } from '../env';
import type { ProviderSettingsData } from '../db/schema';
import { isPlaceholder } from './queries';

type Href = Parameters<typeof getPathname>[0]['href'];

export const absoluteUrl = (href: Href, locale: Locale) => new URL(getPathname({ href, locale }), env().APP_URL).toString();

/** Canonical URL, hreflang alternates and Open Graph for a localised page. */
export function pageMetadata(input: { locale: Locale; title: string; description: string; href: (locale: Locale) => Href; absoluteTitle?: boolean }): Metadata {
  const url = absoluteUrl(input.href(input.locale), input.locale);
  const languages = Object.fromEntries(locales.map((l) => [l, absoluteUrl(input.href(l), l)]));
  return {
    title: input.absoluteTitle ? { absolute: input.title } : input.title,
    description: input.description,
    alternates: { canonical: url, languages: { ...languages, 'x-default': languages.de! } },
    openGraph: { title: input.title, description: input.description, url, siteName: 'GO-SHUTTLE', locale: input.locale === 'de' ? 'de_DE' : 'en_GB', type: 'website', images: ['/opengraph-image'] },
  };
}

export function organizationSchema(provider: ProviderSettingsData, locale: string) {
  const real = (value: string) => (isPlaceholder(value) ? undefined : value);
  return {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: 'GO-SHUTTLE',
    url: env().APP_URL,
    logo: `${env().APP_URL}/icons/icon-512.png`,
    legalName: real(provider.legalName),
    telephone: real(provider.phone),
    email: real(provider.email),
    areaServed: locale === 'de' ? ['Norddeutschland', 'Deutschland'] : ['Northern Germany', 'Germany'],
  };
}

export function faqSchema(items: [string, string][]) {
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: items.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })),
  };
}

export function serviceSchema(name: string, description: string, url: string, area: string) {
  return { '@context': 'https://schema.org', '@type': 'Service', name, description, url, areaServed: area, provider: { '@type': 'Organization', name: 'GO-SHUTTLE', url: env().APP_URL } };
}

export function breadcrumbSchema(items: { name: string; url: string }[]) {
  return { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: items.map((item, i) => ({ '@type': 'ListItem', position: i + 1, name: item.name, item: item.url })) };
}

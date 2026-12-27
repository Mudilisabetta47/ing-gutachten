import type { MetadataRoute } from 'next';
import { airportPages, cities } from '@/content/locations';
import { services } from '@/content/services';
import { locales, type Locale } from '@/i18n/config';
import { absoluteUrl } from '@/server/content/seo';

export const dynamic = 'force-dynamic';

export default function sitemap(): MetadataRoute.Sitemap {
  type Href = Parameters<typeof absoluteUrl>[0];
  const entry = (href: (locale: Locale) => Href, priority: number): MetadataRoute.Sitemap =>
    locales.map((locale) => ({
      url: absoluteUrl(href(locale), locale),
      priority,
      changeFrequency: 'weekly' as const,
      alternates: { languages: Object.fromEntries(locales.map((l) => [l, absoluteUrl(href(l), l)])) },
    }));

  const fixed = ['/', '/services', '/fleet', '/locations', '/airport-transfers', '/business-travel', '/booking', '/faq', '/contact', '/imprint', '/privacy', '/terms', '/carriage', '/cancellation'] as const;
  return [
    ...fixed.flatMap((path) => entry(() => path, path === '/' ? 1 : 0.6)),
    ...services.flatMap((s) => entry((l) => ({ pathname: '/services/[slug]', params: { slug: s.slug[l] } }), 0.8)),
    ...cities.flatMap((c) => entry((l) => ({ pathname: '/locations/[city]', params: { city: c.slug[l] } }), c.core ? 0.8 : 0.5)),
    ...airportPages.flatMap((a) => entry((l) => ({ pathname: '/airport-transfers/[code]', params: { code: a.slug[l] } }), 0.7)),
  ];
}

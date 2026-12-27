import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { Reveal } from '@/components/motion/reveal';
import { BookButton } from '@/components/site/book-button';
import { JsonLd } from '@/components/site/json-ld';
import { PageHero } from '@/components/site/page-hero';
import { Icon } from '@/components/ui/icon';
import { airportBySlug, airportPages, cities } from '@/content/locations';
import { Link } from '@/i18n/navigation';
import { airportPhoto } from '@/server/content/media';
import { absoluteUrl, breadcrumbSchema, pageMetadata, serviceSchema } from '@/server/content/seo';

type Params = { locale: 'de' | 'en'; code: string };

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const { locale, code } = await params;
  const airport = airportBySlug(code, locale);
  if (!airport) return {};
  const title = locale === 'de' ? `Flughafentransfer ${airport.name.de} (${airport.iata})` : `${airport.name.en} (${airport.iata}) transfer`;
  return pageMetadata({ locale, title, description: airport.intro[locale].slice(0, 158), href: (l) => ({ pathname: '/airport-transfers/[code]', params: { code: airport.slug[l] } }) });
}

export default async function AirportPage({ params }: { params: Promise<Params> }) {
  const { locale, code } = await params;
  setRequestLocale(locale);
  const airport = airportBySlug(code, locale);
  if (!airport) notFound();
  const t = await getTranslations('site.airports');
  const url = absoluteUrl({ pathname: '/airport-transfers/[code]', params: { code } }, locale);
  const point = { address: `${airport.name.de} (${airport.iata})`, lat: airport.lat, lng: airport.lng };
  const city = cities.find((c) => c.key === airport.city);
  const rows: [string, string][] = [
    [t('meeting'), airport.meeting[locale]],
    [airport.iata, t('flightInfo')],
    [t('destinations'), airport.destinations.join(', ')],
  ];

  return (
    <>
      <JsonLd data={serviceSchema(`${airport.name[locale]} (${airport.iata})`, airport.intro[locale], url, airport.name[locale])} />
      <JsonLd data={breadcrumbSchema([{ name: t('all'), url: absoluteUrl('/airport-transfers', locale) }, { name: airport.iata, url }])} />
      <PageHero title={airport.name[locale]} lead={airport.intro[locale]} image={airportPhoto(airport.iata)}>
        <BookButton draft={{ dropoff: point }}>
          {t('book', { code: airport.iata })} <Icon name="arrow" size={18} />
        </BookButton>
        <BookButton draft={{ pickup: point }} className="btn btn-ghost-light">
          {airport.iata} → …
        </BookButton>
      </PageHero>
      <section className="section">
        <dl className="wrap">
          {rows.map(([term, text]) => (
            <Reveal key={term} className="grid gap-3 border-b border-line py-8 first:border-t first:border-t-navy-900 md:grid-cols-[1fr_1.6fr] md:gap-16">
              <dt className="h3">{term}</dt>
              <dd className="max-w-2xl text-lg leading-relaxed text-muted">{text}</dd>
            </Reveal>
          ))}
        </dl>
        <nav aria-label={t('all')} className="wrap mt-14 flex flex-wrap gap-x-7 gap-y-3">
          {city && (
            <Link href={{ pathname: '/locations/[city]', params: { city: city.slug[locale] } }} className="link-arrow text-royal-500">
              {city.headline[locale]} <Icon name="arrow" size={16} />
            </Link>
          )}
          {airportPages.filter((a) => a.iata !== airport.iata).map((a) => (
            <Link key={a.iata} href={{ pathname: '/airport-transfers/[code]', params: { code: a.slug[locale] } }} className="text-muted underline-offset-4 hover:text-navy-900 hover:underline">
              {a.name[locale]}
            </Link>
          ))}
        </nav>
      </section>
    </>
  );
}

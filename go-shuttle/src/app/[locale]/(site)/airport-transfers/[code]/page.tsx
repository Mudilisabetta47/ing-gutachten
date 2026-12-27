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
import { media } from '@/server/content/media';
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

  return (
    <>
      <JsonLd data={serviceSchema(`${airport.name[locale]} (${airport.iata})`, airport.intro[locale], url, airport.name[locale])} />
      <JsonLd data={breadcrumbSchema([{ name: t('all'), url: absoluteUrl('/airport-transfers', locale) }, { name: airport.iata, url }])} />
      <PageHero eyebrow={`${t('eyebrow')} · ${airport.iata}`} title={airport.name[locale]} lead={airport.intro[locale]} silhouette="sedan" motif="runway" image={media(`airports/${airport.iata.toLowerCase()}.jpg`)}>
        <BookButton draft={{ dropoff: point }}>
          {t('book', { code: airport.iata })} <Icon name="arrow" size={18} />
        </BookButton>
        <BookButton draft={{ pickup: point }} className="btn btn-ghost-light">
          {airport.iata} → …
        </BookButton>
      </PageHero>
      <section className="section">
        <div className="wrap grid gap-6 md:grid-cols-3">
          <Reveal className="card">
            <Icon name="sign" size={26} className="text-royal-500" />
            <h2 className="h3 mt-6">{t('meeting')}</h2>
            <p className="mt-2 leading-relaxed text-muted">{airport.meeting[locale]}</p>
          </Reveal>
          <Reveal className="card" delay={0.08}>
            <Icon name="plane" size={26} className="text-royal-500" />
            <h2 className="h3 mt-6">{airport.iata}</h2>
            <p className="mt-2 leading-relaxed text-muted">{t('flightInfo')}</p>
          </Reveal>
          <Reveal className="card" delay={0.16}>
            <Icon name="map" size={26} className="text-royal-500" />
            <h2 className="h3 mt-6">{t('destinations')}</h2>
            <ul className="mt-2 space-y-1 text-muted">
              {airport.destinations.map((d) => (
                <li key={d}>{d}</li>
              ))}
            </ul>
          </Reveal>
        </div>
        <nav aria-label={t('all')} className="wrap mt-12 flex flex-wrap gap-2">
          {city && (
            <Link href={{ pathname: '/locations/[city]', params: { city: city.slug[locale] } }} className="btn btn-dark btn-sm">
              {city.headline[locale]}
            </Link>
          )}
          {airportPages.filter((a) => a.iata !== airport.iata).map((a) => (
            <Link key={a.iata} href={{ pathname: '/airport-transfers/[code]', params: { code: a.slug[locale] } }} className="btn btn-secondary btn-sm">
              {a.iata}
            </Link>
          ))}
        </nav>
      </section>
    </>
  );
}

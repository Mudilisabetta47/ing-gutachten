import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { Reveal, SplitHeading } from '@/components/motion/reveal';
import { BookButton } from '@/components/site/book-button';
import { JsonLd } from '@/components/site/json-ld';
import { PageHero } from '@/components/site/page-hero';
import { ServiceIndex } from '@/components/site/service-index';
import { Icon } from '@/components/ui/icon';
import { airportPages, cities, cityBySlug } from '@/content/locations';
import { serviceByKey } from '@/content/services';
import { Link } from '@/i18n/navigation';
import { cityPhoto } from '@/server/content/media';
import { absoluteUrl, breadcrumbSchema, pageMetadata, serviceSchema } from '@/server/content/seo';
import { serviceRows } from '@/server/content/service-rows';

type Params = { locale: 'de' | 'en'; city: string };

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const { locale, city: slug } = await params;
  const city = cityBySlug(slug, locale);
  if (!city) return {};
  return pageMetadata({
    locale,
    title: city.headline[locale],
    description: city.intro[locale].split('. ').slice(0, 2).join('. ').slice(0, 158),
    href: (l) => ({ pathname: '/locations/[city]', params: { city: city.slug[l] } }),
  });
}

export default async function CityPage({ params }: { params: Promise<Params> }) {
  const { locale, city: slug } = await params;
  setRequestLocale(locale);
  const city = cityBySlug(slug, locale);
  if (!city) notFound();
  const t = await getTranslations('site.cities');
  const name = city.name[locale];
  const url = absoluteUrl({ pathname: '/locations/[city]', params: { city: slug } }, locale);
  const nearby = cities.filter((c) => c.key !== city.key && c.core === city.core).slice(0, 8);

  return (
    <>
      <JsonLd data={serviceSchema(city.headline[locale], city.intro[locale], url, name)} />
      <JsonLd data={breadcrumbSchema([{ name: t('all'), url: absoluteUrl('/locations', locale) }, { name, url }])} />
      <PageHero title={city.headline[locale]} image={cityPhoto(city.key)}>
        <BookButton draft={{ pickup: { address: `${city.name.de}, Deutschland`, lat: city.lat, lng: city.lng } }}>
          {t('bookFrom', { city: name })} <Icon name="arrow" size={18} />
        </BookButton>
      </PageHero>
      <section className="section">
        <div className="wrap grid gap-14 lg:grid-cols-[1.3fr_1fr] lg:gap-24">
          <Reveal>
            <p className="text-[clamp(1.5rem,2.6vw,2.25rem)] font-medium leading-[1.28] tracking-[-0.022em]">{city.intro[locale]}</p>
          </Reveal>
          <Reveal delay={0.1}>
            <h2 className="eyebrow">{t('routes')}</h2>
            <ul className="mt-3 border-t border-navy-900">
              {city.routes[locale].map(([route, note]) => (
                <li key={route} className="border-b border-line py-4">
                  <p className="text-lg font-medium">{route}</p>
                  <p className="mt-1 leading-relaxed text-muted">{note}</p>
                </li>
              ))}
            </ul>
            <h2 className="eyebrow mt-10">{t('airports')}</h2>
            <ul className="mt-3 flex flex-wrap gap-x-6 gap-y-3">
              {city.airports.map((iata) => {
                const airport = airportPages.find((a) => a.iata === iata);
                return airport ? (
                  <li key={iata}>
                    <Link href={{ pathname: '/airport-transfers/[code]', params: { code: airport.slug[locale] } }} className="link-arrow">
                      {airport.name[locale]} <Icon name="arrow" size={16} />
                    </Link>
                  </li>
                ) : null;
              })}
            </ul>
          </Reveal>
        </div>
      </section>
      <section className="section bg-mist">
        <div className="wrap">
          <SplitHeading text={t('services')} className="h2 mb-12" />
          <ServiceIndex items={serviceRows(locale, city.services.flatMap((key) => serviceByKey(key) ?? []))} />
          <nav aria-label={t('all')} className="mt-16 flex flex-wrap gap-x-6 gap-y-2 text-[0.95rem]">
            {nearby.map((c) => (
              <Link key={c.key} href={{ pathname: '/locations/[city]', params: { city: c.slug[locale] } }} className="text-muted underline-offset-4 hover:text-navy-900 hover:underline">
                {c.headline[locale]}
              </Link>
            ))}
          </nav>
        </div>
      </section>
    </>
  );
}

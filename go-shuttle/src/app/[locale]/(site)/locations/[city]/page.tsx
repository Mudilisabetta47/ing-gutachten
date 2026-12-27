import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { Reveal } from '@/components/motion/reveal';
import { BookButton } from '@/components/site/book-button';
import { JsonLd } from '@/components/site/json-ld';
import { PageHero } from '@/components/site/page-hero';
import { ServiceCard } from '@/components/site/service-card';
import { Icon } from '@/components/ui/icon';
import { airportPages, cities, cityBySlug } from '@/content/locations';
import { serviceByKey } from '@/content/services';
import { Link } from '@/i18n/navigation';
import { media } from '@/server/content/media';
import { absoluteUrl, breadcrumbSchema, pageMetadata, serviceSchema } from '@/server/content/seo';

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
      <PageHero eyebrow={t('eyebrow')} title={city.headline[locale]} silhouette={city.core ? 'sedan' : 'limousine'} motif="city" image={media(`cities/${city.key}.jpg`)}>
        <BookButton draft={{ pickup: { address: `${city.name.de}, Deutschland`, lat: city.lat, lng: city.lng } }}>
          {t('bookFrom', { city: name })} <Icon name="arrow" size={18} />
        </BookButton>
      </PageHero>
      <section className="section">
        <div className="wrap grid gap-12 lg:grid-cols-[1.1fr_1fr]">
          <Reveal>
            <p className="text-xl font-semibold leading-relaxed md:text-2xl">{city.intro[locale]}</p>
          </Reveal>
          <Reveal delay={0.1}>
            <h2 className="eyebrow">{t('routes')}</h2>
            <ul className="mt-4">
              {city.routes[locale].map(([route, note]) => (
                <li key={route} className="border-b border-line py-4">
                  <p className="flex items-center gap-2 font-bold">
                    <Icon name="route" className="shrink-0 text-royal-500" /> {route}
                  </p>
                  <p className="mt-1 pl-7 text-sm leading-relaxed text-muted">{note}</p>
                </li>
              ))}
            </ul>
            <h2 className="eyebrow mt-10">{t('airports')}</h2>
            <ul className="mt-4 flex flex-wrap gap-2">
              {city.airports.map((iata) => {
                const airport = airportPages.find((a) => a.iata === iata);
                return airport ? (
                  <li key={iata}>
                    <Link href={{ pathname: '/airport-transfers/[code]', params: { code: airport.slug[locale] } }} className="btn btn-secondary btn-sm">
                      <Icon name="plane" size={16} /> {airport.name[locale]}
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
          <h2 className="h2">{t('services')}</h2>
          <div className="mt-10 grid gap-4 md:grid-cols-2 lg:grid-cols-4">
            {city.services.map((key) => {
              const s = serviceByKey(key);
              return s ? <ServiceCard key={key} service={s} locale={locale} /> : null;
            })}
          </div>
          <nav aria-label={t('all')} className="mt-14 flex flex-wrap gap-x-5 gap-y-2 text-sm font-bold">
            {nearby.map((c) => (
              <Link key={c.key} href={{ pathname: '/locations/[city]', params: { city: c.slug[locale] } }} className="text-muted hover:text-royal-500">
                {c.headline[locale]}
              </Link>
            ))}
          </nav>
        </div>
      </section>
    </>
  );
}

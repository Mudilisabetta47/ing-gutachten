import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { PageHero } from '@/components/site/page-hero';
import { Icon } from '@/components/ui/icon';
import { airportPages } from '@/content/locations';
import { Link } from '@/i18n/navigation';
import { media } from '@/server/content/media';
import { pageMetadata } from '@/server/content/seo';

export async function generateMetadata({ params }: { params: Promise<{ locale: 'de' | 'en' }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'site.airports' });
  return pageMetadata({ locale, title: t('indexTitle'), description: t('indexText'), href: () => '/airport-transfers' });
}

export default async function AirportsPage({ params }: { params: Promise<{ locale: 'de' | 'en' }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations('site.airports');
  return (
    <>
      <PageHero title={t('indexTitle')} lead={t('indexText')} image={media('airport.jpg')} />
      <section className="section">
        <ul className="wrap">
          {airportPages.map((a) => (
            <li key={a.iata} className="border-b border-line first:border-t first:border-t-navy-900">
              <Link href={{ pathname: '/airport-transfers/[code]', params: { code: a.slug[locale] } }} className="group grid grid-cols-[5rem_1fr_auto] items-baseline gap-x-6 py-6 md:grid-cols-[9rem_1fr_1.2fr_auto]">
                <span className="text-2xl font-medium tracking-tight text-royal-500 md:text-4xl">{a.iata}</span>
                <span className="h3 transition-transform duration-700 ease-out-expo group-hover:translate-x-2">{a.name[locale]}</span>
                <span className="col-span-3 mt-2 line-clamp-2 text-muted md:col-span-1 md:mt-0">{a.intro[locale]}</span>
                <Icon name="arrow" size={22} className="row-start-1 self-center justify-self-end text-muted transition-colors group-hover:text-royal-500 md:row-auto" />
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}

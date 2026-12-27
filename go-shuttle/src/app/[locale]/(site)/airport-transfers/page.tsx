import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { Reveal } from '@/components/motion/reveal';
import { PageHero } from '@/components/site/page-hero';
import { Icon } from '@/components/ui/icon';
import { airportPages } from '@/content/locations';
import { Link } from '@/i18n/navigation';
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
      <PageHero eyebrow={t('eyebrow')} title={t('indexTitle')} lead={t('indexText')} motif="runway" />
      <section className="section">
        <ul className="wrap grid gap-4 md:grid-cols-2">
          {airportPages.map((a, i) => (
            <Reveal as="li" key={a.iata} delay={(i % 2) * 0.08}>
              <Link href={{ pathname: '/airport-transfers/[code]', params: { code: a.slug[locale] } }} className="group flex h-full gap-6 rounded-lg border border-line p-6 transition-colors duration-500 hover:border-navy-900">
                <span className="text-3xl font-extrabold tracking-tight text-royal-500">{a.iata}</span>
                <span className="flex-1">
                  <span className="h3 block">{a.name[locale]}</span>
                  <span className="mt-2 line-clamp-2 block text-sm text-muted">{a.intro[locale]}</span>
                </span>
                <Icon name="arrow" className="self-center transition-transform duration-500 ease-out-expo group-hover:translate-x-1.5" />
              </Link>
            </Reveal>
          ))}
        </ul>
      </section>
    </>
  );
}

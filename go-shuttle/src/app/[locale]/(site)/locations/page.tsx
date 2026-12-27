import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { GermanyMap } from '@/components/site/germany-map';
import { PageHero } from '@/components/site/page-hero';
import { pageMetadata } from '@/server/content/seo';

export async function generateMetadata({ params }: { params: Promise<{ locale: 'de' | 'en' }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'site.cities' });
  return pageMetadata({ locale, title: t('indexTitle'), description: t('indexText'), href: () => '/locations' });
}

export default async function LocationsPage({ params }: { params: Promise<{ locale: 'de' | 'en' }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations('site.cities');
  return (
    <>
      <PageHero eyebrow={t('eyebrow')} title={t('indexTitle')} lead={t('indexText')} motif="city" />
      <section className="on-dark section bg-navy-900 text-white">
        <div className="wrap">
          <GermanyMap />
        </div>
      </section>
    </>
  );
}

import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { PageHero } from '@/components/site/page-hero';
import { ServiceIndex } from '@/components/site/service-index';
import { media } from '@/server/content/media';
import { pageMetadata } from '@/server/content/seo';
import { serviceRows } from '@/server/content/service-rows';

export async function generateMetadata({ params }: { params: Promise<{ locale: 'de' | 'en' }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'site.services' });
  return pageMetadata({ locale, title: t('title'), description: t('text'), href: () => '/services' });
}

export default async function ServicesPage({ params }: { params: Promise<{ locale: 'de' | 'en' }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations('site.services');
  return (
    <>
      <PageHero title={t('title')} lead={t('text')} image={media('road.jpg', 'hero.jpg')} />
      <section className="section">
        <div className="wrap">
          <ServiceIndex items={serviceRows(locale)} />
        </div>
      </section>
    </>
  );
}

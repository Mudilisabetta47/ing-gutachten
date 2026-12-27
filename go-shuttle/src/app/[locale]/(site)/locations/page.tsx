import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { Coverage } from '@/components/site/coverage';
import { PageHero } from '@/components/site/page-hero';
import { media } from '@/server/content/media';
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
      <PageHero title={t('indexTitle')} lead={t('indexText')} image={media('city.jpg', 'road.jpg')} />
      <section className="section bg-mist">
        <div className="wrap">
          <Coverage />
        </div>
      </section>
    </>
  );
}

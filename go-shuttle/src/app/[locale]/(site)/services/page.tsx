import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { Reveal } from '@/components/motion/reveal';
import { PageHero } from '@/components/site/page-hero';
import { ServiceCard } from '@/components/site/service-card';
import { services } from '@/content/services';
import { pageMetadata } from '@/server/content/seo';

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
      <PageHero eyebrow={t('eyebrow')} title={t('title')} lead={t('text')} motif="city" />
      <section className="section">
        <div className="wrap grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {services.map((s, i) => (
            <Reveal key={s.key} delay={(i % 3) * 0.07} className="flex [&>a]:w-full">
              <ServiceCard service={s} locale={locale} />
            </Reveal>
          ))}
        </div>
      </section>
    </>
  );
}

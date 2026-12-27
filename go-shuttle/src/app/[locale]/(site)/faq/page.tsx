import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { FaqList } from '@/components/site/faq-list';
import { JsonLd } from '@/components/site/json-ld';
import { PageHero } from '@/components/site/page-hero';
import { faqs } from '@/content/faq';
import { Link } from '@/i18n/navigation';
import { faqSchema, pageMetadata } from '@/server/content/seo';

export async function generateMetadata({ params }: { params: Promise<{ locale: 'de' | 'en' }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'site.faq' });
  return pageMetadata({ locale, title: t('title'), description: t('text'), href: () => '/faq' });
}

export default async function FaqPage({ params }: { params: Promise<{ locale: 'de' | 'en' }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations('site.faq');
  const items = faqs.map((f) => [f.q[locale], f.a[locale]] as [string, string]);
  return (
    <>
      <JsonLd data={faqSchema(items)} />
      <PageHero eyebrow={t('eyebrow')} title={t('title')} lead={t('text')} />
      <section className="section">
        <div className="wrap max-w-3xl">
          <FaqList items={items} />
          <p className="mt-10">
            <Link href="/contact" className="link-arrow">
              {t('more')}
            </Link>
          </p>
        </div>
      </section>
    </>
  );
}

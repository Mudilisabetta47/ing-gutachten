import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { ContactForm } from '@/components/site/contact-form';
import { PageHero } from '@/components/site/page-hero';
import { pageMetadata } from '@/server/content/seo';
import { getProviderSettings, isPlaceholder } from '@/server/content/queries';

export async function generateMetadata({ params }: { params: Promise<{ locale: 'de' | 'en' }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'site.contact' });
  return pageMetadata({ locale, title: t('title'), description: t('text'), href: () => '/contact' });
}

export default async function ContactPage({ params }: { params: Promise<{ locale: 'de' | 'en' }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations('site.contact');
  const provider = await getProviderSettings();
  return (
    <>
      <PageHero eyebrow={t('eyebrow')} title={t('title')} lead={t('text')}>
        {!isPlaceholder(provider.phone) && (
          <a className="btn btn-light" href={`tel:${provider.phone.replace(/\s/g, '')}`}>
            {provider.phone}
          </a>
        )}
        {!isPlaceholder(provider.email) && (
          <a className="btn btn-ghost-light" href={`mailto:${provider.email}`}>
            {provider.email}
          </a>
        )}
      </PageHero>
      <section className="section bg-mist">
        <div className="wrap max-w-3xl">
          <div className="card">
            <ContactForm />
          </div>
        </div>
      </section>
    </>
  );
}

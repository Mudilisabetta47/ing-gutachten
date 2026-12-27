import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { getContentPage, getProviderSettings } from '@/server/content/queries';
import { pageMetadata } from '@/server/content/seo';
import { legalDefaults, type LegalSlug } from '@/server/content/legal';
import type { Pathname } from '@/i18n/routing';
import { Markdown } from './markdown';
import { PageHero } from './page-hero';

async function load(slug: LegalSlug, locale: 'de' | 'en') {
  const stored = await getContentPage(slug, locale);
  return stored ?? legalDefaults(slug, locale, await getProviderSettings());
}

/** Factory for the administrable legal pages. */
export function legalPage(slug: LegalSlug, path: Pathname & ('/imprint' | '/privacy' | '/terms' | '/carriage' | '/cancellation' | '/provider' | '/licensing')) {
  async function generateMetadata({ params }: { params: Promise<{ locale: 'de' | 'en' }> }): Promise<Metadata> {
    const { locale } = await params;
    const page = await load(slug, locale);
    return pageMetadata({ locale, title: page.title, description: page.title, href: () => path });
  }
  async function Page({ params }: { params: Promise<{ locale: 'de' | 'en' }> }) {
    const { locale } = await params;
    setRequestLocale(locale);
    const t = await getTranslations('site.footer');
    const page = await load(slug, locale);
    return (
      <>
        <PageHero eyebrow={t('legal')} title={page.title} />
        <article className="section">
          <div className="wrap max-w-3xl">
            <Markdown source={page.body} />
          </div>
        </article>
      </>
    );
  }
  return { generateMetadata, Page };
}

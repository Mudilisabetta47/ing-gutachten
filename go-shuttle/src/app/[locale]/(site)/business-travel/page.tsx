import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { Reveal } from '@/components/motion/reveal';
import { PageHero } from '@/components/site/page-hero';
import { Link } from '@/i18n/navigation';
import { media } from '@/server/content/media';
import { pageMetadata } from '@/server/content/seo';

export async function generateMetadata({ params }: { params: Promise<{ locale: 'de' | 'en' }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'site.business' });
  return pageMetadata({ locale, title: t('title'), description: t('text'), href: () => '/business-travel' });
}

export default async function BusinessTravelPage({ params }: { params: Promise<{ locale: 'de' | 'en' }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations('site.business');
  const nav = await getTranslations('site.nav');
  const features = ['booking', 'approval', 'cost', 'billing', 'limits', 'api'] as const;
  return (
    <>
      <PageHero title={t('title')} lead={t('text')} image={media('business.jpg', 'interior.jpg')}>
        <Link href="/auth/register-business" className="btn btn-primary">
          {t('cta')}
        </Link>
        <Link href="/auth/login" className="btn btn-ghost-light">
          {nav('login')}
        </Link>
      </PageHero>
      <section className="section">
        <dl className="wrap">
          {features.map((key) => (
            <Reveal key={key} className="grid gap-3 border-b border-line py-9 first:border-t first:border-t-navy-900 md:grid-cols-[1fr_1.4fr] md:gap-16">
              <dt className="h2 !text-[clamp(1.6rem,3vw,2.6rem)]">{t(`features.${key}.title`)}</dt>
              <dd className="lead max-w-xl self-center">{t(`features.${key}.text`)}</dd>
            </Reveal>
          ))}
        </dl>
      </section>
    </>
  );
}

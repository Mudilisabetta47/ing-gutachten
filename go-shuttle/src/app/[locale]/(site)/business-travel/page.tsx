import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { Reveal } from '@/components/motion/reveal';
import { PageHero } from '@/components/site/page-hero';
import { Icon, type IconName } from '@/components/ui/icon';
import { Link } from '@/i18n/navigation';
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
  const features: { key: 'booking' | 'approval' | 'cost' | 'billing' | 'limits' | 'api'; icon: IconName }[] = [
    { key: 'booking', icon: 'users' },
    { key: 'approval', icon: 'check' },
    { key: 'cost', icon: 'grid' },
    { key: 'billing', icon: 'invoice' },
    { key: 'limits', icon: 'sliders' },
    { key: 'api', icon: 'key' },
  ];
  return (
    <>
      <PageHero eyebrow={t('eyebrow')} title={t('title')} lead={t('text')} motif="office" silhouette="sedan">
        <Link href="/auth/register-business" className="btn btn-primary">
          {t('cta')}
        </Link>
        <Link href="/auth/login" className="btn btn-ghost-light">
          Login
        </Link>
      </PageHero>
      <section className="section">
        <ul className="wrap grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {features.map(({ key, icon }, i) => (
            <Reveal as="li" key={key} delay={(i % 3) * 0.08} className="card">
              <span className="grid size-12 place-items-center rounded-md bg-navy-900 text-white">
                <Icon name={icon} size={24} />
              </span>
              <h2 className="h3 mt-10">{t(`features.${key}.title`)}</h2>
              <p className="mt-2 leading-relaxed text-muted">{t(`features.${key}.text`)}</p>
            </Reveal>
          ))}
        </ul>
      </section>
    </>
  );
}

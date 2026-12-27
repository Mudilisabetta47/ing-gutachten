import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { Reveal } from '@/components/motion/reveal';
import { BookButton } from '@/components/site/book-button';
import { PageHero } from '@/components/site/page-hero';
import { VehicleArt } from '@/components/brand/vehicle-art';
import { Icon } from '@/components/ui/icon';
import { fleetForLocale } from '@/server/content/fleet';
import { media } from '@/server/content/media';
import { pageMetadata } from '@/server/content/seo';

export async function generateMetadata({ params }: { params: Promise<{ locale: 'de' | 'en' }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'site.fleet' });
  return pageMetadata({ locale, title: t('title'), description: t('text'), href: () => '/fleet' });
}

export default async function FleetPage({ params }: { params: Promise<{ locale: 'de' | 'en' }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations('site.fleet');
  const classes = await fleetForLocale(locale);
  return (
    <>
      <PageHero eyebrow={t('eyebrow')} title={t('title')} lead={t('text')} silhouette="van" />
      <div className="section">
        <div className="wrap space-y-6">
          {classes.length === 0 && <p className="lead">{t('none')}</p>}
          {classes.map((c, i) => {
            const photo = media(`fleet/${c.code}.jpg`);
            return (
              <Reveal as="article" key={c.code} className="grid overflow-hidden rounded-xl border border-line lg:grid-cols-2">
                <div className={`flex items-center bg-[radial-gradient(130%_100%_at_50%_100%,#22366a_0%,#101b30_55%,#090f1d_100%)] p-6 ${i % 2 ? 'lg:order-2' : ''}`}>
                  {photo ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={photo} alt={c.name} className="w-full rounded-md" loading="lazy" />
                  ) : (
                    <VehicleArt type={c.silhouette} className="w-full" />
                  )}
                </div>
                <div className="p-6 md:p-10">
                  <h2 className="h2">{c.name}</h2>
                  <p className="lead mt-3">{c.description}</p>
                  <ul className="mt-6 grid gap-2 text-sm font-bold sm:grid-cols-2">
                    <li className="flex items-center gap-2">
                      <Icon name="users" className="text-royal-500" /> {t('passengers', { count: c.maxPassengers })}
                    </li>
                    <li className="flex items-center gap-2">
                      <Icon name="luggage" className="text-royal-500" /> {t('luggage', { count: c.maxLuggage })}
                    </li>
                  </ul>
                  {c.examples && (
                    <p className="mt-4 text-sm text-muted">
                      {t('examples')}: {c.examples} {t('orSimilar')}
                    </p>
                  )}
                  <BookButton draft={{ classCode: c.code }} className="btn btn-primary mt-8">
                    {t('choose')}
                  </BookButton>
                </div>
              </Reveal>
            );
          })}
        </div>
      </div>
    </>
  );
}

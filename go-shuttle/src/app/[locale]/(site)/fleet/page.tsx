import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { Frame } from '@/components/media/frame';
import { MaskReveal } from '@/components/motion/parallax';
import { Reveal } from '@/components/motion/reveal';
import { BookButton } from '@/components/site/book-button';
import { PageHero } from '@/components/site/page-hero';
import { Icon } from '@/components/ui/icon';
import { fleetSlug } from '@/content/fleet';
import { Link } from '@/i18n/navigation';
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
  const photoNote = (await getTranslations('site.hero'))('photo');
  const classes = await fleetForLocale(locale);
  return (
    <>
      <PageHero title={t('title')} lead={t('text')} image={media('fleet/first.jpg', 'hero.jpg')} />
      <nav aria-label={t('overview')} className="border-b border-line">
        <ul className="wrap grid gap-px sm:grid-cols-2 lg:grid-cols-3">
          {classes.map((c) => (
            <li key={c.code} className="border-b border-line py-6 lg:border-b-0">
              <a href={`#${c.code}`} className="group block">
                <span className="flex items-baseline justify-between gap-4">
                  <span className="text-2xl font-medium tracking-tight">{c.name}</span>
                  <Icon name="arrow" size={18} className="text-muted transition-transform duration-500 ease-out-expo group-hover:translate-x-1 group-hover:text-royal-500" />
                </span>
                <span className="mt-1 block text-sm text-muted">{c.onRequestOnly ? t('groupSize') : `${t('passengers', { count: c.maxPassengers })}, ${t('luggage', { count: c.maxLuggage })}`}</span>
              </a>
            </li>
          ))}
        </ul>
      </nav>
      <div className="section">
        <div className="wrap space-y-24 md:space-y-40">
          {classes.length === 0 && <p className="lead">{t('none')}</p>}
          {classes.map((c) => (
            <article key={c.code} id={c.code} className="scroll-mt-24">
              <MaskReveal>
                <Frame src={c.photo} alt={c.name} label={c.name} sizes="(min-width: 1440px) 1330px, 100vw" className="aspect-[4/3] md:aspect-[21/9]" note={photoNote} />
              </MaskReveal>
              <Reveal className="mt-8 grid gap-6 lg:grid-cols-[1fr_1.2fr] lg:gap-24">
                <div>
                  <h2 className="h2">{c.name}</h2>
                  <p className="lead mt-4 max-w-md">{c.description}</p>
                </div>
                <div>
                  <dl className="border-t border-navy-900">
                    <div className="flex justify-between gap-6 border-b border-line py-3">
                      <dt className="text-muted">{t('capacity')}</dt>
                      <dd className="text-right">{c.onRequestOnly ? t('groupSize') : `${t('passengers', { count: c.maxPassengers })}, ${t('luggage', { count: c.maxLuggage })}`}</dd>
                    </div>
                    {c.examples && (
                      <div className="flex justify-between gap-6 border-b border-line py-3">
                        <dt className="text-muted">{t('examples')}</dt>
                        <dd className="text-right">
                          {c.examples} {t('orSimilar')}
                        </dd>
                      </div>
                    )}
                  </dl>
                  <div className="mt-8 flex flex-wrap items-center gap-6">
                    {c.onRequestOnly ? (
                      <Link href={{ pathname: '/fleet/[class]', params: { class: fleetSlug(c.code, locale) } }} className="btn btn-primary">
                        {t('requestQuote')} <Icon name="arrow" size={18} />
                      </Link>
                    ) : (
                      <BookButton draft={{ classCode: c.code }} className="btn btn-primary">
                        {t('choose')} <Icon name="arrow" size={18} />
                      </BookButton>
                    )}
                    <Link href={{ pathname: '/fleet/[class]', params: { class: fleetSlug(c.code, locale) } }} className="link-arrow">
                      {t('details')}
                    </Link>
                  </div>
                </div>
              </Reveal>
            </article>
          ))}
        </div>
      </div>
    </>
  );
}

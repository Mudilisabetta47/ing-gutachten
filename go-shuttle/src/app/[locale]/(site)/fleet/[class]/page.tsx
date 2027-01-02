import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { Frame } from '@/components/media/frame';
import { MaskReveal } from '@/components/motion/parallax';
import { Reveal, SplitHeading } from '@/components/motion/reveal';
import { BookButton } from '@/components/site/book-button';
import { ContactForm } from '@/components/site/contact-form';
import { JsonLd } from '@/components/site/json-ld';
import { PageHero } from '@/components/site/page-hero';
import { ServiceIndex } from '@/components/site/service-index';
import { Icon } from '@/components/ui/icon';
import { codeForSlug, fleetPageFor, fleetSlug } from '@/content/fleet';
import { serviceByKey } from '@/content/services';
import { Link } from '@/i18n/navigation';
import { fleetForLocale } from '@/server/content/fleet';
import { absoluteUrl, breadcrumbSchema, pageMetadata, serviceSchema } from '@/server/content/seo';
import { serviceRows } from '@/server/content/service-rows';

type Params = { locale: 'de' | 'en'; class: string };

async function load(params: Promise<Params>) {
  const { locale, class: slug } = await params;
  const classes = await fleetForLocale(locale);
  const code = codeForSlug(slug, classes.map((c) => c.code), locale);
  return { locale, item: classes.find((c) => c.code === code) ?? null, classes };
}

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const { locale, item } = await load(params);
  if (!item) return {};
  return pageMetadata({
    locale,
    title: `${item.name} – ${locale === 'de' ? 'Fahrzeugklasse' : 'vehicle class'}`,
    description: item.description.slice(0, 155),
    href: (l) => ({ pathname: '/fleet/[class]', params: { class: fleetSlug(item.code, l) } }),
  });
}

export default async function FleetClassPage({ params }: { params: Promise<Params> }) {
  const { locale, item, classes } = await load(params);
  setRequestLocale(locale);
  if (!item) notFound();
  const t = await getTranslations('site.fleet');
  const page = fleetPageFor(item.code);
  const url = absoluteUrl({ pathname: '/fleet/[class]', params: { class: fleetSlug(item.code, locale) } }, locale);
  const related = page.services.flatMap((key) => serviceByKey(key) ?? []);
  const others = classes.filter((c) => c.code !== item.code);

  return (
    <>
      <JsonLd data={serviceSchema(item.name, item.description, url, locale === 'de' ? 'Deutschland' : 'Germany')} />
      <JsonLd data={breadcrumbSchema([{ name: t('title'), url: absoluteUrl('/fleet', locale) }, { name: item.name, url }])} />
      <PageHero title={item.name} lead={page.headline[locale]} image={item.photo}>
        {item.onRequestOnly ? (
          <a href="#request" className="btn btn-primary">
            {t('requestQuote')}
          </a>
        ) : (
          <BookButton draft={{ classCode: item.code }}>
            {t('choose')} <Icon name="arrow" size={18} />
          </BookButton>
        )}
      </PageHero>

      <section className="section">
        <div className="wrap grid gap-14 lg:grid-cols-[1.3fr_1fr] lg:gap-24">
          <Reveal>
            <p className="text-[clamp(1.6rem,3vw,2.5rem)] font-medium leading-[1.22] tracking-[-0.025em]">{item.description}</p>
            <dl className="mt-10 border-t border-navy-900">
              <div className="flex justify-between gap-6 border-b border-line py-4">
                <dt className="text-muted">{t('capacity')}</dt>
                <dd className="text-right">
                  {item.onRequestOnly ? t('groupSize') : `${t('passengers', { count: item.maxPassengers })}, ${t('luggage', { count: item.maxLuggage })}`}
                </dd>
              </div>
              {item.examples && (
                <div className="flex justify-between gap-6 border-b border-line py-4">
                  <dt className="text-muted">{t('examples')}</dt>
                  <dd className="text-right">
                    {item.examples} {t('orSimilar')}
                  </dd>
                </div>
              )}
            </dl>
            <p className="mt-4 text-sm text-muted">{t('examplesNote')}</p>
          </Reveal>
          {page.occasions[locale].length > 0 && (
            <Reveal delay={0.1}>
              <h2 className="eyebrow">{t('occasions')}</h2>
              <ul className="mt-3 border-t border-navy-900">
                {page.occasions[locale].map((o) => (
                  <li key={o} className="border-b border-line py-3.5 text-lg">
                    {o}
                  </li>
                ))}
              </ul>
            </Reveal>
          )}
        </div>
      </section>

      <section className="bg-mist">
        <div className="grid lg:grid-cols-2">
          <MaskReveal className="min-h-[55svh]">
            <Frame src={item.photo} alt={item.name} label={item.name} sizes="(min-width: 1024px) 50vw, 100vw" className="size-full min-h-[55svh]" note={t('photoNote')} />
          </MaskReveal>
          <div className="section px-5 md:px-10 lg:px-16">
            <SplitHeading text={t('onBoard')} className="h2" />
            <dl className="mt-10 border-t border-navy-900">
              {page.comfort[locale].map(([head, text]) => (
                <div key={head} className="border-b border-line py-6">
                  <dt className="h3">{head}</dt>
                  <dd className="mt-2 max-w-lg leading-relaxed text-muted">{text}</dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
      </section>

      {item.onRequestOnly && (
        <section id="request" className="section scroll-mt-16">
          <div className="wrap grid gap-12 lg:grid-cols-[1fr_1.5fr] lg:gap-24">
            <SplitHeading text={t('requestQuote')} className="h2" />
            <ContactForm subject={item.name} />
          </div>
        </section>
      )}

      {related.length > 0 && (
        <section className="section">
          <div className="wrap">
            <h2 className="eyebrow mb-3">{t('matchingServices')}</h2>
            <ServiceIndex items={serviceRows(locale, related)} />
          </div>
        </section>
      )}

      <nav aria-label={t('otherClasses')} className="border-t border-line">
        <div className="wrap flex flex-wrap items-center gap-x-8 gap-y-3 py-10">
          <span className="eyebrow">{t('otherClasses')}</span>
          {others.map((c) => (
            <Link key={c.code} href={{ pathname: '/fleet/[class]', params: { class: fleetSlug(c.code, locale) } }} className="link-arrow">
              {c.name}
            </Link>
          ))}
        </div>
      </nav>
    </>
  );
}

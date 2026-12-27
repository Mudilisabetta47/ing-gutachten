import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { Frame } from '@/components/media/frame';
import { MaskReveal } from '@/components/motion/parallax';
import { Reveal, SplitHeading } from '@/components/motion/reveal';
import { BookButton } from '@/components/site/book-button';
import { ContactForm } from '@/components/site/contact-form';
import { FaqList } from '@/components/site/faq-list';
import { JsonLd } from '@/components/site/json-ld';
import { PageHero } from '@/components/site/page-hero';
import { ServiceIndex } from '@/components/site/service-index';
import { Icon } from '@/components/ui/icon';
import { serviceByKey, serviceBySlug } from '@/content/services';
import { media, servicePhoto } from '@/server/content/media';
import { absoluteUrl, breadcrumbSchema, faqSchema, pageMetadata, serviceSchema } from '@/server/content/seo';
import { serviceRows } from '@/server/content/service-rows';

type Params = { locale: 'de' | 'en'; slug: string };

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const { locale, slug } = await params;
  const service = serviceBySlug(slug, locale);
  if (!service) return {};
  return pageMetadata({
    locale,
    title: `${service.title[locale]} ${locale === 'de' ? 'in Norddeutschland' : 'in Northern Germany'}`,
    description: service.intro[locale].slice(0, 155).replace(/\s+\S*$/, '') + ' …',
    href: (l) => ({ pathname: '/services/[slug]', params: { slug: service.slug[l] } }),
  });
}

export default async function ServicePage({ params }: { params: Promise<Params> }) {
  const { locale, slug } = await params;
  setRequestLocale(locale);
  const service = serviceBySlug(slug, locale);
  if (!service) notFound();
  const t = await getTranslations('site.services');
  const title = service.title[locale];
  const vehicle = { vip: 'first', 'trade-fair': 'business_van', 'event-shuttle': 'business_van', 'staff-shuttle': 'business_van', artists: 'vip_van', wedding: 'first' }[service.key];
  const draft = { tripType: service.trip, classCode: vehicle };
  const url = absoluteUrl({ pathname: '/services/[slug]', params: { slug } }, locale);
  const related = service.related.flatMap((key) => serviceByKey(key) ?? []);

  return (
    <>
      <JsonLd data={serviceSchema(title, service.intro[locale], url, locale === 'de' ? 'Norddeutschland' : 'Northern Germany')} />
      <JsonLd data={faqSchema(service.faq[locale])} />
      <JsonLd data={breadcrumbSchema([{ name: t('all'), url: absoluteUrl('/services', locale) }, { name: title, url }])} />
      <PageHero title={title} lead={service.teaser[locale]} image={servicePhoto(service.key)}>
        {service.requestOnly ? (
          <a href="#request" className="btn btn-primary">
            {t('request')}
          </a>
        ) : (
          <BookButton draft={draft}>
            {t('book')} <Icon name="arrow" size={18} />
          </BookButton>
        )}
      </PageHero>

      <section className="section">
        <div className="wrap grid gap-14 lg:grid-cols-[1.4fr_1fr] lg:gap-24">
          <Reveal>
            <p className="text-[clamp(1.6rem,3vw,2.5rem)] font-medium leading-[1.22] tracking-[-0.025em]">{service.intro[locale]}</p>
          </Reveal>
          <Reveal delay={0.1}>
            <h2 className="eyebrow">{t('occasions')}</h2>
            <ul className="mt-3 border-t border-navy-900">
              {service.occasions[locale].map((o) => (
                <li key={o} className="border-b border-line py-3.5 text-lg">
                  {o}
                </li>
              ))}
            </ul>
          </Reveal>
        </div>
      </section>

      <section className="bg-mist">
        <div className="grid lg:grid-cols-2">
          <MaskReveal className="min-h-[55svh]">
            <Frame src={media(`services/${service.key}-detail.jpg`, 'interior.jpg')} alt="" label={title} sizes="(min-width: 1024px) 50vw, 100vw" className="size-full min-h-[55svh]" />
          </MaskReveal>
          <div className="section px-5 md:px-10 lg:px-16">
            <SplitHeading text={t('highlights')} className="h2" />
            <dl className="mt-10 border-t border-navy-900">
              {service.highlights[locale].map(([head, text]) => (
                <div key={head} className="border-b border-line py-6">
                  <dt className="h3">{head}</dt>
                  <dd className="mt-2 max-w-lg leading-relaxed text-muted">{text}</dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
      </section>

      <section className="section">
        <div className="wrap grid gap-12 lg:grid-cols-[1fr_1.5fr] lg:gap-24">
          <SplitHeading text={t('questions')} className="h2" />
          <FaqList items={service.faq[locale]} />
        </div>
      </section>

      {service.requestOnly && (
        <section id="request" className="section scroll-mt-16 bg-mist">
          <div className="wrap grid gap-12 lg:grid-cols-[1fr_1.5fr] lg:gap-24">
            <SplitHeading text={t('request')} className="h2" />
            <ContactForm subject={title} />
          </div>
        </section>
      )}

      <section className="pb-24 md:pb-40">
        <div className="wrap">
          <h2 className="eyebrow mb-3">{t('related')}</h2>
          <ServiceIndex items={serviceRows(locale, related)} />
        </div>
      </section>
    </>
  );
}

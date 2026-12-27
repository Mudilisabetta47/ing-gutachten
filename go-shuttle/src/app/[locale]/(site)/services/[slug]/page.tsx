import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { Reveal } from '@/components/motion/reveal';
import { BookButton } from '@/components/site/book-button';
import { ContactForm } from '@/components/site/contact-form';
import { FaqList } from '@/components/site/faq-list';
import { JsonLd } from '@/components/site/json-ld';
import { PageHero } from '@/components/site/page-hero';
import { SectionHeading } from '@/components/site/section-heading';
import { ServiceCard } from '@/components/site/service-card';
import { Icon } from '@/components/ui/icon';
import { serviceByKey, serviceBySlug } from '@/content/services';
import { media } from '@/server/content/media';
import { absoluteUrl, breadcrumbSchema, faqSchema, pageMetadata, serviceSchema } from '@/server/content/seo';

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
  const draft = { tripType: service.trip, classCode: service.key === 'vip' ? 'first' : service.silhouette === 'van' ? 'business_van' : service.silhouette === 'vipvan' ? 'vip_van' : undefined };
  const url = absoluteUrl({ pathname: '/services/[slug]', params: { slug } }, locale);

  return (
    <>
      <JsonLd data={serviceSchema(title, service.intro[locale], url, locale === 'de' ? 'Norddeutschland' : 'Northern Germany')} />
      <JsonLd data={faqSchema(service.faq[locale])} />
      <JsonLd data={breadcrumbSchema([{ name: t('eyebrow'), url: absoluteUrl('/services', locale) }, { name: title, url }])} />
      <PageHero eyebrow={t('eyebrow')} title={title} lead={service.teaser[locale]} silhouette={service.silhouette} motif={service.motif} image={media(`services/${service.key}.jpg`)}>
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
        <div className="wrap grid gap-12 lg:grid-cols-[1.15fr_1fr]">
          <Reveal>
            <p className="text-2xl font-semibold leading-snug tracking-tight md:text-3xl">{service.intro[locale]}</p>
          </Reveal>
          <Reveal delay={0.12}>
            <h2 className="eyebrow">{t('occasions')}</h2>
            <ul className="mt-5">
              {service.occasions[locale].map((o) => (
                <li key={o} className="flex gap-3 border-b border-line py-3.5 font-semibold">
                  <Icon name="check" className="mt-0.5 shrink-0 text-royal-500" />
                  {o}
                </li>
              ))}
            </ul>
          </Reveal>
        </div>
      </section>

      <section className="section bg-mist">
        <div className="wrap">
          <h2 className="h2">{t('highlights')}</h2>
          <ol className="mt-10 grid gap-4 md:grid-cols-3">
            {service.highlights[locale].map(([head, text], i) => (
              <Reveal as="li" key={head} delay={i * 0.1} className="card">
                <span className="text-sm font-extrabold text-royal-500">0{i + 1}</span>
                <h3 className="h3 mt-8">{head}</h3>
                <p className="mt-2 leading-relaxed text-muted">{text}</p>
              </Reveal>
            ))}
          </ol>
        </div>
      </section>

      <section className="section">
        <div className="wrap grid gap-12 lg:grid-cols-[1fr_1.5fr]">
          <SectionHeading eyebrow="FAQ" title={t('questions')} />
          <FaqList items={service.faq[locale]} />
        </div>
      </section>

      {service.requestOnly && (
        <section id="request" className="section scroll-mt-20 bg-mist">
          <div className="wrap max-w-3xl">
            <h2 className="h2 mb-8">{t('request')}</h2>
            <div className="card">
              <ContactForm subject={title} />
            </div>
          </div>
        </section>
      )}

      <section className="section pt-0">
        <div className="wrap">
          <h2 className="h3 mb-6 pt-16">{t('related')}</h2>
          <div className="grid gap-4 md:grid-cols-3">
            {service.related.map((key) => {
              const other = serviceByKey(key);
              return other ? <ServiceCard key={key} service={other} locale={locale} /> : null;
            })}
          </div>
        </div>
      </section>
    </>
  );
}

import { getTranslations, setRequestLocale } from 'next-intl/server';
import { ContactForm } from '@/components/site/contact-form';
import { FaqList } from '@/components/site/faq-list';
import { FleetShowcase } from '@/components/site/fleet-showcase';
import { GermanyMap } from '@/components/site/germany-map';
import { Hero } from '@/components/site/home/hero';
import { ProcessStory } from '@/components/site/home/process';
import { ScrollStatement } from '@/components/site/home/statement';
import { SectionHeading } from '@/components/site/section-heading';
import { ServiceCard } from '@/components/site/service-card';
import { Reveal } from '@/components/motion/reveal';
import { JsonLd } from '@/components/site/json-ld';
import { Icon, type IconName } from '@/components/ui/icon';
import { faqs } from '@/content/faq';
import { services } from '@/content/services';
import { pick } from '@/i18n/config';
import { Link } from '@/i18n/navigation';
import { fleetForLocale } from '@/server/content/fleet';
import { media } from '@/server/content/media';
import { getProviderSettings, isPlaceholder } from '@/server/content/queries';
import { organizationSchema, faqSchema } from '@/server/content/seo';

export default async function HomePage({ params }: { params: Promise<{ locale: 'de' | 'en' }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations('site');
  const [classes, provider] = await Promise.all([fleetForLocale(locale), getProviderSettings()]);
  const faq = faqs.slice(0, 6).map((f) => [pick(f.q, locale), pick(f.a, locale)] as [string, string]);
  const businessFeatures: { key: 'booking' | 'approval' | 'cost' | 'billing' | 'limits' | 'api'; icon: IconName }[] = [
    { key: 'booking', icon: 'users' },
    { key: 'approval', icon: 'check' },
    { key: 'cost', icon: 'grid' },
    { key: 'billing', icon: 'invoice' },
    { key: 'limits', icon: 'sliders' },
    { key: 'api', icon: 'key' },
  ];

  return (
    <>
      <JsonLd data={organizationSchema(provider, locale)} />
      <JsonLd data={faqSchema(faq)} />
      <Hero videoUrl={media('hero.mp4')} posterUrl={media('hero-poster.jpg')} />

      {/* Everything below slides over the sticky hero. */}
      <div className="relative z-10">
        <section className="section -mt-6 rounded-t-[2rem] bg-white">
          <div className="wrap">
            <ScrollStatement text={t('intro.statement')} />
            <ul className="mt-16 grid gap-8 md:grid-cols-3">
              {(['price', 'tracking', 'guest'] as const).map((key, i) => (
                <Reveal as="li" key={key} delay={i * 0.1} className="border-t-2 border-navy-900 pt-5">
                  <h3 className="h3">{t(`intro.points.${key}`)}</h3>
                  <p className="mt-2 leading-relaxed text-muted">{t(`intro.points.${key}Text`)}</p>
                </Reveal>
              ))}
            </ul>
          </div>
        </section>

        <section className="bg-mist py-20 md:py-28" id="fleet">
          <div className="wrap">
            <SectionHeading eyebrow={t('fleet.eyebrow')} title={t('fleet.title')} text={t('fleet.text')} />
          </div>
          <div className="mt-10">
            <FleetShowcase classes={classes} />
          </div>
        </section>

        <section className="section bg-white">
          <div className="wrap">
            <div className="flex flex-wrap items-end justify-between gap-6">
              <SectionHeading eyebrow={t('services.eyebrow')} title={t('services.title')} text={t('services.text')} />
              <Link href="/services" className="link-arrow">
                {t('services.all')} <Icon name="arrow" />
              </Link>
            </div>
            <div className="mt-12 grid gap-4 md:grid-cols-3">
              {services.slice(0, 7).map((s, i) => (
                <Reveal key={s.key} delay={(i % 3) * 0.08} className={i === 0 ? 'md:col-span-2' : ''}>
                  <ServiceCard service={s} locale={locale} large={i === 0} />
                </Reveal>
              ))}
              <Reveal delay={0.16} className="flex">
                <ul className="flex w-full flex-col justify-center rounded-lg bg-mist p-6">
                  {services.slice(7).map((s) => (
                    <li key={s.key} className="border-b border-line last:border-0">
                      <Link href={{ pathname: '/services/[slug]', params: { slug: s.slug[locale] } }} className="group flex items-center justify-between gap-3 py-2.5 text-sm font-bold">
                        {pick(s.title, locale)}
                        <Icon name="arrow" size={16} className="text-royal-500 transition-transform duration-500 group-hover:translate-x-1" />
                      </Link>
                    </li>
                  ))}
                </ul>
              </Reveal>
            </div>
          </div>
        </section>

        <section className="on-dark section overflow-hidden rounded-t-[2rem] bg-navy-900 text-white">
          <div className="wrap">
            <SectionHeading eyebrow={t('area.eyebrow')} title={t('area.title')} text={t('area.text')} />
            <div className="mt-12">
              <GermanyMap />
            </div>
          </div>
        </section>

        <section className="on-dark section bg-navy-950 text-white">
          <div className="wrap">
            <SectionHeading eyebrow={t('process.eyebrow')} title={t('process.title')} />
            <div className="mt-10">
              <ProcessStory />
            </div>
          </div>
        </section>

        <section className="section -mt-1 rounded-b-[2rem] bg-royal-500 text-white">
          <div className="wrap on-dark">
            <p className="text-[0.72rem] font-extrabold uppercase tracking-[0.2em] text-white/70">{t('business.eyebrow')}</p>
            <h2 className="h2 mt-3 max-w-2xl">{t('business.title')}</h2>
            <p className="mt-5 max-w-2xl text-lg leading-relaxed text-white/80">{t('business.text')}</p>
            <ul className="mt-12 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {businessFeatures.map(({ key, icon }, i) => (
                <Reveal as="li" key={key} delay={(i % 3) * 0.08} className="rounded-lg border border-white/20 bg-white/[0.07] p-6">
                  <Icon name={icon} size={24} />
                  <h3 className="mt-4 text-lg font-bold">{t(`business.features.${key}.title`)}</h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-white/75">{t(`business.features.${key}.text`)}</p>
                </Reveal>
              ))}
            </ul>
            <div className="mt-10 flex flex-wrap gap-3">
              <Link href="/auth/register-business" className="btn btn-light">
                {t('business.cta')}
              </Link>
              <Link href="/business-travel" className="btn btn-ghost-light">
                {t('business.learn')}
              </Link>
            </div>
          </div>
        </section>

        <section className="section bg-white">
          <div className="wrap grid gap-12 lg:grid-cols-[1fr_1.4fr]">
            <div className="lg:sticky lg:top-28 lg:self-start">
              <SectionHeading eyebrow={t('faq.eyebrow')} title={t('faq.title')} text={t('faq.text')} />
              <Link href="/contact" className="link-arrow mt-6">
                {t('faq.more')} <Icon name="arrow" />
              </Link>
            </div>
            <FaqList items={faq} />
          </div>
        </section>

        <section className="section bg-mist" id="contact">
          <div className="wrap grid gap-12 lg:grid-cols-[1fr_1.2fr]">
            <div>
              <SectionHeading eyebrow={t('contact.eyebrow')} title={t('contact.title')} text={t('contact.text')} />
              <dl className="mt-8 space-y-3 text-sm">
                {!isPlaceholder(provider.phone) && (
                  <div className="flex items-center gap-3">
                    <dt>
                      <Icon name="phone" className="text-royal-500" />
                      <span className="sr-only">{t('contact.phone')}</span>
                    </dt>
                    <dd>
                      <a className="font-bold" href={`tel:${provider.phone.replace(/\s/g, '')}`}>
                        {provider.phone}
                      </a>
                    </dd>
                  </div>
                )}
                {!isPlaceholder(provider.email) && (
                  <div className="flex items-center gap-3">
                    <dt>
                      <Icon name="mail" className="text-royal-500" />
                      <span className="sr-only">{t('contact.email')}</span>
                    </dt>
                    <dd>
                      <a className="font-bold" href={`mailto:${provider.email}`}>
                        {provider.email}
                      </a>
                    </dd>
                  </div>
                )}
              </dl>
            </div>
            <div className="card">
              <ContactForm />
            </div>
          </div>
        </section>
      </div>
    </>
  );
}

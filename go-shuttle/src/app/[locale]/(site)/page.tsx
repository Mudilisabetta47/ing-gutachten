import { getTranslations, setRequestLocale } from 'next-intl/server';
import { Frame } from '@/components/media/frame';
import { Magnetic, ScrollWindow } from '@/components/motion/effects';
import { MaskReveal, Parallax } from '@/components/motion/parallax';
import { Reveal, SplitHeading } from '@/components/motion/reveal';
import { ContactForm } from '@/components/site/contact-form';
import { Coverage } from '@/components/site/coverage';
import { FaqList } from '@/components/site/faq-list';
import { FleetShowcase } from '@/components/site/fleet-showcase';
import { Hero } from '@/components/site/home/hero';
import { Process } from '@/components/site/home/process';
import { Scene } from '@/components/site/home/scene';
import { ScrollStatement } from '@/components/site/home/statement';
import { JsonLd } from '@/components/site/json-ld';
import { SectionHeading } from '@/components/site/section-heading';
import { ServiceIndex } from '@/components/site/service-index';
import { Icon } from '@/components/ui/icon';
import { faqs } from '@/content/faq';
import { airportPages } from '@/content/locations';
import { Link } from '@/i18n/navigation';
import { fleetForLocale } from '@/server/content/fleet';
import { media } from '@/server/content/media';
import { getProviderSettings, isPlaceholder } from '@/server/content/queries';
import { faqSchema, organizationSchema } from '@/server/content/seo';
import { serviceRows } from '@/server/content/service-rows';

export default async function HomePage({ params }: { params: Promise<{ locale: 'de' | 'en' }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations('site');
  const [classes, provider] = await Promise.all([fleetForLocale(locale), getProviderSettings()]);
  const faq = faqs.slice(0, 6).map((f) => [f.q[locale], f.a[locale]] as [string, string]);
  const features = ['booking', 'approval', 'cost', 'billing', 'limits', 'api'] as const;
  // The scroll story only appears once all of its pictures exist.
  const acts = (['light', 'rings', 'seats', 'arrival'] as const).flatMap((key) => {
    const image = media(`scene/${key}.jpg`);
    return image ? [{ image, mobileImage: media(`scene/${key}-mobile.jpg`) ?? undefined, title: t(`scene.acts.${key}.title`), text: t(`scene.acts.${key}.text`) }] : [];
  });

  return (
    <>
      <JsonLd data={organizationSchema(provider, locale)} />
      <JsonLd data={faqSchema(faq)} />
      <Hero videoUrl={media('hero.mp4')} imageUrl={media('hero.jpg')} mobileImageUrl={media('hero-mobile.jpg')} />

      <section className="section">
        <div className="wrap">
          <ScrollStatement text={t('intro.statement')} />
          <dl className="mt-20 border-t border-navy-900 lg:ml-[33%]">
            {(['price', 'tracking', 'guest'] as const).map((key, i) => (
              <Reveal key={key} delay={i * 0.06} className="grid gap-2 border-b border-line py-6 md:grid-cols-[1fr_1.4fr] md:gap-10">
                <dt className="h3">{t(`intro.points.${key}`)}</dt>
                <dd className="leading-relaxed text-muted">{t(`intro.points.${key}Text`)}</dd>
              </Reveal>
            ))}
          </dl>
        </div>
      </section>

      {acts.length === 4 && <Scene acts={acts} label={t('scene.label')} cta={t('nav.book')} note={t('hero.photo')} />}

      <section id="fleet" className="section !pb-24 md:!pb-40">
        <div className="wrap">
          <SectionHeading title={t('fleet.title')} text={t('fleet.text')} />
        </div>
        <div className="mt-12 lg:mt-0">
          <FleetShowcase classes={classes} />
        </div>
      </section>

      <section className="section bg-mist">
        <div className="wrap">
          <SectionHeading title={t('services.title')} text={t('services.text')} />
          <div className="mt-14">
            <ServiceIndex items={serviceRows(locale)} />
          </div>
        </div>
      </section>

      <ScrollWindow>
      <section className="on-dark relative bg-navy-950 text-white">
        <Parallax amount={14} className="h-[88svh] min-h-[520px]">
          <Frame src={media('band.jpg', 'airport.jpg')} alt={t('band.alt')} label="Airport" className="size-full" />
        </Parallax>
        <div aria-hidden="true" className="absolute inset-0 bg-[linear-gradient(to_top,rgb(10_17_32/0.85),rgb(10_17_32/0.1)_60%)]" />
        <div className="absolute inset-x-0 bottom-0">
          <div className="wrap grid gap-8 pb-10 md:pb-16 lg:grid-cols-[1.4fr_1fr] lg:items-end">
            <SplitHeading text={t('band.title')} className="h1 max-w-4xl" />
            <div className="lg:justify-self-end">
              <ul className="flex flex-wrap gap-x-5 gap-y-1 text-sm text-white/75">
                {airportPages.slice(0, 4).map((a) => (
                  <li key={a.iata}>
                    <Link href={{ pathname: '/airport-transfers/[code]', params: { code: a.slug[locale] } }} className="underline-offset-4 hover:underline">
                      {a.name[locale]}
                    </Link>
                  </li>
                ))}
              </ul>
              <Link href="/airport-transfers" className="link-arrow mt-5">
                {t('band.cta')} <Icon name="arrow" size={18} />
              </Link>
            </div>
          </div>
        </div>
      </section>
      </ScrollWindow>

      <section className="section">
        <div className="wrap">
          <SectionHeading title={t('area.title')} text={t('area.text')} />
          <div className="mt-16">
            <Coverage />
          </div>
        </div>
      </section>

      <section className="on-dark section bg-navy-900 text-white">
        <div className="wrap">
          <SplitHeading text={t('process.title')} className="h2 mb-16 max-w-2xl" />
          <Process />
        </div>
      </section>

      <section className="grid lg:grid-cols-2">
        <MaskReveal className="min-h-[60svh] lg:min-h-full">
          <Frame src={media('business.jpg', 'interior.jpg')} alt={t('business.title')} label="Business" sizes="(min-width: 1024px) 50vw, 100vw" className="size-full min-h-[60svh]" />
        </MaskReveal>
        <div className="section px-5 md:px-10 lg:px-16">
          <SplitHeading text={t('business.title')} className="h2" />
          <p className="lead mt-6 max-w-xl">{t('business.text')}</p>
          <dl className="mt-10 border-t border-navy-900">
            {features.map((key) => (
              <div key={key} className="grid gap-1 border-b border-line py-4 sm:grid-cols-[13rem_1fr] sm:gap-6">
                <dt className="font-medium">{t(`business.features.${key}.title`)}</dt>
                <dd className="text-muted">{t(`business.features.${key}.text`)}</dd>
              </div>
            ))}
          </dl>
          <div className="mt-10 flex flex-wrap items-center gap-8">
            <Magnetic>
              <Link href="/auth/register-business" className="btn btn-primary">
                {t('business.cta')}
              </Link>
            </Magnetic>
            <Link href="/business-travel" className="link-arrow">
              {t('business.learn')} <Icon name="arrow" size={18} />
            </Link>
          </div>
        </div>
      </section>

      <section className="section bg-mist">
        <div className="wrap grid gap-12 lg:grid-cols-[1fr_1.5fr] lg:gap-24">
          <div className="lg:sticky lg:top-28 lg:self-start">
            <SplitHeading text={t('faq.title')} className="h2" />
            <p className="lead mt-5">{t('faq.text')}</p>
            <Link href="/faq" className="link-arrow mt-8">
              FAQ <Icon name="arrow" size={18} />
            </Link>
          </div>
          <FaqList items={faq} />
        </div>
      </section>

      <section className="section" id="contact">
        <div className="wrap grid gap-12 lg:grid-cols-[1fr_1.5fr] lg:gap-24">
          <div>
            <SplitHeading text={t('contact.title')} className="h2" />
            <p className="lead mt-5">{t('contact.text')}</p>
            <ul className="mt-8 space-y-2 text-2xl font-medium tracking-tight">
              {!isPlaceholder(provider.phone) && (
                <li>
                  <a href={`tel:${provider.phone.replace(/\s/g, '')}`} className="underline-offset-4 hover:underline">
                    {provider.phone}
                  </a>
                </li>
              )}
              {!isPlaceholder(provider.email) && (
                <li>
                  <a href={`mailto:${provider.email}`} className="underline-offset-4 hover:underline">
                    {provider.email}
                  </a>
                </li>
              )}
            </ul>
          </div>
          <ContactForm />
        </div>
      </section>
    </>
  );
}

import { getLocale, getTranslations } from 'next-intl/server';
import { cities } from '@/content/locations';
import { services } from '@/content/services';
import { pick } from '@/i18n/config';
import { Link } from '@/i18n/navigation';
import { Logo } from '../brand/logo';

export async function Footer() {
  const t = await getTranslations('site.footer');
  const nav = await getTranslations('site.nav');
  const locale = (await getLocale()) as 'de' | 'en';

  const legal = [
    ['/imprint', t('imprint')],
    ['/privacy', t('privacy')],
    ['/terms', t('terms')],
    ['/carriage', t('carriage')],
    ['/cancellation', t('cancellation')],
    ['/licensing', t('licensing')],
    ['/provider', t('provider')],
    ['/cookies', t('cookies')],
  ] as const;

  const heading = 'text-[0.7rem] font-extrabold uppercase tracking-[0.18em] text-white/50';
  const link = 'text-sm text-white/75 transition-colors hover:text-white';

  return (
    <footer className="on-dark bg-navy-950 pb-10 pt-20 text-white">
      <div className="wrap">
        <div className="grid gap-12 lg:grid-cols-[1.4fr_2fr]">
          <div>
            <Logo inverted />
            <p className="mt-5 max-w-xs text-sm leading-relaxed text-white/65">{t('claim')}</p>
          </div>
          <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <h2 className={heading}>{t('services')}</h2>
              <ul className="mt-4 space-y-2.5">
                {services.slice(0, 7).map((s) => (
                  <li key={s.key}>
                    <Link className={link} href={{ pathname: '/services/[slug]', params: { slug: s.slug[locale] } }}>
                      {pick(s.title, locale)}
                    </Link>
                  </li>
                ))}
                <li>
                  <Link className={`${link} font-bold`} href="/services">
                    {nav('services')} →
                  </Link>
                </li>
              </ul>
            </div>
            <div>
              <h2 className={heading}>{t('regions')}</h2>
              <ul className="mt-4 space-y-2.5">
                {cities.filter((c) => c.core).map((c) => (
                  <li key={c.key}>
                    <Link className={link} href={{ pathname: '/locations/[city]', params: { city: c.slug[locale] } }}>
                      {pick(c.name, locale)}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <h2 className={heading}>{t('company')}</h2>
              <ul className="mt-4 space-y-2.5">
                <li><Link className={link} href="/fleet">{nav('fleet')}</Link></li>
                <li><Link className={link} href="/airport-transfers">{nav('airports')}</Link></li>
                <li><Link className={link} href="/business-travel">{nav('business')}</Link></li>
                <li><Link className={link} href="/faq">{nav('faq')}</Link></li>
                <li><Link className={link} href="/contact">{nav('contact')}</Link></li>
                <li><Link className={link} href="/driver">{t('driverLogin')}</Link></li>
              </ul>
            </div>
            <div>
              <h2 className={heading}>{t('legal')}</h2>
              <ul className="mt-4 space-y-2.5">
                {legal.map(([href, label]) => (
                  <li key={href}>
                    <Link className={link} href={href}>
                      {label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
        <p className="mt-16 border-t border-white/10 pt-6 text-xs text-white/45">
          © {new Date().getFullYear()} GO-SHUTTLE. {t('rights')}
        </p>
      </div>
    </footer>
  );
}

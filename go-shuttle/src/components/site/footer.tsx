import { getLocale, getTranslations } from 'next-intl/server';
import { cities } from '@/content/locations';
import { services } from '@/content/services';
import { Link } from '@/i18n/navigation';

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

  const heading = 'text-sm text-white/45';
  const link = 'text-[0.95rem] text-white/85 transition-colors hover:text-white hover:underline underline-offset-4';

  return (
    <footer className="on-dark overflow-hidden bg-navy-950 pt-24 text-white">
      <div className="wrap">
        <div className="grid gap-12 border-t border-white/20 pt-10 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <h2 className={heading}>{t('services')}</h2>
            <ul className="mt-4 space-y-2">
              {services.slice(0, 7).map((s) => (
                <li key={s.key}>
                  <Link className={link} href={{ pathname: '/services/[slug]', params: { slug: s.slug[locale] } }}>
                    {s.title[locale]}
                  </Link>
                </li>
              ))}
              <li>
                <Link className={link} href="/services">
                  {nav('services')} →
                </Link>
              </li>
            </ul>
          </div>
          <div>
            <h2 className={heading}>{t('regions')}</h2>
            <ul className="mt-4 space-y-2">
              {cities.filter((c) => c.core).map((c) => (
                <li key={c.key}>
                  <Link className={link} href={{ pathname: '/locations/[city]', params: { city: c.slug[locale] } }}>
                    {c.name[locale]}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <h2 className={heading}>{t('company')}</h2>
            <ul className="mt-4 space-y-2">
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
            <ul className="mt-4 space-y-2">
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
        <div className="mt-20 flex flex-wrap justify-between gap-4 text-sm text-white/45">
          <p>{t('claim')}</p>
          <p>{t('photos')}</p>
          <p>
            © {new Date().getFullYear()} GO-SHUTTLE. {t('rights')}
          </p>
        </div>
      </div>
      {/* Wordmark as a closing signature. */}
      <svg aria-hidden="true" viewBox="0 0 1000 150" className="wrap mt-6 block w-full">
        <text x="0" y="138" textLength="1000" lengthAdjust="spacingAndGlyphs" fill="currentColor" fontSize="168" fontWeight="600" letterSpacing="-6">
          GO-SHUTTLE
        </text>
      </svg>
    </footer>
  );
}

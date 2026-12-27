import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { Logo } from '@/components/brand/logo';
import { LanguageSwitcher } from '@/components/site/language-switcher';
import { TrackingView } from '@/components/tracking/tracking-view';
import { Link } from '@/i18n/navigation';
import { trackRide } from '@/server/tracking';

export const metadata: Metadata = { robots: { index: false }, referrer: 'no-referrer' };

export default async function Page({ params }: { params: Promise<{ locale: 'de' | 'en'; token: string }> }) {
  const { locale, token } = await params;
  setRequestLocale(locale);
  const t = await getTranslations('tracking');
  const decoded = decodeURIComponent(token).slice(0, 200);
  return (
    <div className="min-h-screen">
      <header className="border-b border-line">
        <div className="wrap flex h-16 items-center justify-between">
          <Link href="/" aria-label="GO-SHUTTLE">
            <Logo />
          </Link>
          <LanguageSwitcher />
        </div>
      </header>
      <main id="main" className="wrap py-10">
        <h1 className="eyebrow mb-4">{t('title')}</h1>
        <TrackingView token={decoded} initial={await trackRide(decoded)} mapStyleUrl={process.env.MAP_STYLE_URL || null} />
      </main>
    </div>
  );
}

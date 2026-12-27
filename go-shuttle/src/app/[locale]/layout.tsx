import type { Metadata, Viewport } from 'next';
import { hasLocale, NextIntlClientProvider } from 'next-intl';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { notFound } from 'next/navigation';
import type { ReactNode } from 'react';
import { MotionProvider } from '@/components/motion/motion-provider';
import { SmoothScroll } from '@/components/motion/smooth-scroll';
import { rtlLocales } from '@/i18n/config';
import { routing } from '@/i18n/routing';
import { env } from '@/server/env';
import '../globals.css';

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale: locale as 'de', namespace: 'site.meta' });
  return {
    metadataBase: new URL(env().APP_URL),
    title: { default: t('title'), template: '%s · GO-SHUTTLE' },
    description: t('description'),
    applicationName: 'GO-SHUTTLE',
    icons: { icon: '/icons/icon.svg', apple: '/icons/apple-touch-icon.png' },
    openGraph: { siteName: 'GO-SHUTTLE', type: 'website', locale: locale === 'de' ? 'de_DE' : 'en_GB' },
    twitter: { card: 'summary_large_image' },
  };
}

export const viewport: Viewport = { themeColor: '#101b30', width: 'device-width', initialScale: 1, viewportFit: 'cover' };

// Every page is rendered per request: CSP nonces and session-aware navigation require it.
export const dynamic = 'force-dynamic';

export default async function LocaleLayout({ children, params }: { children: ReactNode; params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  return (
    <html lang={locale} dir={rtlLocales.includes(locale) ? 'rtl' : 'ltr'} suppressHydrationWarning>
      <body>
        {/* Without JavaScript nothing may stay hidden behind an entrance animation. */}
        <noscript>
          <style>{'[data-reveal]{opacity:1!important;transform:none!important;clip-path:none!important;filter:none!important}[data-scene]{display:none!important}[data-scene-stack]{display:block!important}'}</style>
        </noscript>
        <NextIntlClientProvider>
          <MotionProvider>
            <SmoothScroll />
            {children}
          </MotionProvider>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}

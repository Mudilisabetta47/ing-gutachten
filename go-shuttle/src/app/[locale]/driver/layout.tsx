import type { Metadata } from 'next';
import { setRequestLocale } from 'next-intl/server';
import type { ReactNode } from 'react';
import { Logo } from '@/components/brand/logo';
import { DriverRuntime } from '@/components/driver/pwa';
import { TabBar } from '@/components/driver/tab-bar';
import { LanguageSwitcher } from '@/components/site/language-switcher';
import { requirePage } from '@/server/auth/guard';

export const metadata: Metadata = {
  title: 'GO-SHUTTLE Driver',
  manifest: '/driver.webmanifest',
  robots: { index: false },
  appleWebApp: { capable: true, title: 'GS Driver', statusBarStyle: 'black-translucent' },
};

export default async function DriverLayout({ children, params }: { children: ReactNode; params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale as 'de');
  const session = await requirePage(locale, 'driver.access');
  return (
    <div className="min-h-screen bg-mist pb-24">
      <header className="on-dark sticky top-0 z-30 flex items-center justify-between bg-navy-950 px-4 py-3 pt-[max(0.75rem,env(safe-area-inset-top))]">
        <Logo inverted />
        <div className="flex items-center gap-3 text-sm text-white">
          <span>{session.user.firstName}</span>
          <LanguageSwitcher light />
        </div>
      </header>
      <DriverRuntime />
      <main id="main" className="mx-auto max-w-xl space-y-4 p-4">
        {children}
      </main>
      <TabBar />
    </div>
  );
}

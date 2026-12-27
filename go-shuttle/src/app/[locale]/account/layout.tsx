import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import type { ReactNode } from 'react';
import { AppShell, type NavItem } from '@/components/app/app-shell';
import { requirePage } from '@/server/auth/guard';

export const metadata: Metadata = { robots: { index: false } };

export default async function AccountLayout({ children, params }: { children: ReactNode; params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale as 'de');
  const session = await requirePage(locale, 'account.access');
  const t = await getTranslations('account.nav');
  const items: NavItem[] = [
    { href: '/account', label: t('overview'), icon: 'grid' },
    { href: '/account/bookings', label: t('bookings'), icon: 'route' },
    { href: '/account/invoices', label: t('invoices'), icon: 'invoice' },
    { href: '/account/addresses', label: t('addresses'), icon: 'pin' },
    { href: '/account/payment', label: t('payment'), icon: 'card' },
    { href: '/account/support', label: t('support'), icon: 'headset' },
    { href: '/account/profile', label: t('profile'), icon: 'user' },
  ];
  return (
    <AppShell items={items} title="GO-SHUTTLE" userName={`${session.user.firstName} ${session.user.lastName}`}>
      {children}
    </AppShell>
  );
}

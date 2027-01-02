import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import type { ReactNode } from 'react';
import { AppShell, type NavItem } from '@/components/app/app-shell';
import { requirePage } from '@/server/auth/guard';
import { can, type Permission } from '@/server/auth/permissions';
import { dashboard } from '@/server/reporting/stats';

export const metadata: Metadata = { robots: { index: false }, title: { default: 'GO-SHUTTLE Operations', template: '%s · Operations' } };

export default async function OpsLayout({ children, params }: { children: ReactNode; params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale as 'de');
  const session = await requirePage(locale, 'ops.access');
  const t = await getTranslations('ops');
  const stats = await dashboard();
  const all: (NavItem & { permission: Permission })[] = [
    { href: '/ops', label: t('nav.dashboard'), icon: 'navigation', permission: 'ops.dispatch', badge: stats.warnings.delayed },
    { href: '/ops/dispatch', label: t('nav.dispatch'), icon: 'calendar', permission: 'ops.dispatch', badge: stats.warnings.unassigned },
    { href: '/ops/bookings', label: t('nav.bookings'), icon: 'ticket', permission: 'ops.bookings', badge: stats.openRequests + stats.warnings.cancellations },
    { href: '/ops/fleet', label: t('nav.fleet'), icon: 'car', permission: 'ops.fleet', badge: stats.warnings.damages },
    { href: '/ops/drivers', label: t('nav.drivers'), icon: 'steering', permission: 'ops.drivers' },
    { href: '/ops/shifts', label: t('nav.shifts'), icon: 'clock', permission: 'ops.drivers' },
    { href: '/ops/companies', label: t('nav.companies'), icon: 'briefcase', permission: 'ops.companies' },
    { href: '/ops/pricing', label: t('nav.pricing'), icon: 'sliders', permission: 'ops.pricing' },
    { href: '/ops/invoices', label: t('nav.invoices'), icon: 'invoice', permission: 'ops.finance' },
    { href: '/ops/reports', label: t('nav.reports'), icon: 'grid', permission: 'ops.finance' },
    { href: '/ops/support', label: t('nav.support'), icon: 'headset', permission: 'ops.support', badge: stats.warnings.tickets },
    { href: '/ops/content', label: t('nav.content'), icon: 'file', permission: 'ops.content' },
    { href: '/ops/users', label: t('nav.users'), icon: 'lock', permission: 'ops.users' },
    { href: '/ops/audit', label: t('nav.audit'), icon: 'shield', permission: 'ops.audit' },
  ];
  const items = all.filter((i) => can(session.user.role, i.permission)).map(({ permission: _permission, ...item }) => item);
  return (
    <AppShell items={items} title={t('title')} userName={`${session.user.firstName} ${session.user.lastName}`}>
      {children}
    </AppShell>
  );
}

import { and, eq, sql } from 'drizzle-orm';
import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import type { ReactNode } from 'react';
import { AppShell, type NavItem } from '@/components/app/app-shell';
import { requirePage } from '@/server/auth/guard';
import { companyCan } from '@/server/auth/permissions';
import { getDb } from '@/server/db';
import { bookings } from '@/server/db/schema';

export const metadata: Metadata = { robots: { index: false } };

export default async function BusinessLayout({ children, params }: { children: ReactNode; params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale as 'de');
  const session = await requirePage(locale, 'business.access');
  const t = await getTranslations('business.nav');
  const company = session.user.company;
  const active = company?.status === 'active';
  const may = (p: Parameters<typeof companyCan>[1]) => Boolean(active && company && companyCan(company.role, p));
  const [pending] = may('bookings.approve')
    ? await getDb().select({ c: sql<number>`count(*)::int` }).from(bookings).where(and(eq(bookings.companyId, company!.id), eq(bookings.status, 'pending_approval')))
    : [{ c: 0 }];
  const items: NavItem[] = [
    { href: '/business', label: t('dashboard'), icon: 'grid' },
    ...(may('book') ? [{ href: '/business/book', label: t('book'), icon: 'plus' } as const] : []),
    ...(active ? [{ href: '/business/bookings', label: t('bookings'), icon: 'route' } as const] : []),
    ...(may('bookings.approve') ? [{ href: '/business/approvals', label: t('approvals'), icon: 'check', badge: pending!.c } as const] : []),
    ...(may('employees.manage') ? [{ href: '/business/team', label: t('team'), icon: 'users' } as const] : []),
    ...(may('invoices.view') ? [{ href: '/business/invoices', label: t('invoices'), icon: 'invoice' } as const] : []),
    ...(may('statistics.view') ? [{ href: '/business/reports', label: t('reports'), icon: 'chart' } as const] : []),
    ...(may('apikeys.manage') ? [{ href: '/business/api', label: t('api'), icon: 'key' } as const] : []),
  ];
  return (
    <AppShell items={items} title={company?.name ?? 'GO-SHUTTLE'} userName={`${session.user.firstName} ${session.user.lastName}`}>
      {children}
    </AppShell>
  );
}

'use client';

import { useTranslations } from 'next-intl';
import { Link, usePathname } from '@/i18n/navigation';
import { Icon } from '../ui/icon';

export function TabBar() {
  const t = useTranslations('driver.nav');
  const pathname = usePathname();
  const tabs = [
    { href: '/driver', label: t('today'), icon: 'route' },
    { href: '/driver/schedule', label: t('schedule'), icon: 'calendar' },
    { href: '/driver/vehicle', label: t('vehicle'), icon: 'car' },
    { href: '/driver/chat', label: t('chat'), icon: 'chat' },
  ] as const;
  return (
    <nav className="on-dark fixed inset-x-0 bottom-0 z-40 grid grid-cols-4 bg-navy-950 pb-[env(safe-area-inset-bottom)]" aria-label={t('today')}>
      {tabs.map((tab) => {
        const active = tab.href === '/driver' ? pathname === '/driver' || pathname.startsWith('/driver/rides') : pathname.startsWith(tab.href);
        return (
          <Link key={tab.href} href={tab.href} aria-current={active ? 'page' : undefined} className={`flex min-h-16 flex-col items-center justify-center gap-1 border-t-2 text-xs ${active ? 'border-royal-500 text-white' : 'border-transparent text-white/60'}`}>
            <Icon name={tab.icon} size={22} />
            {tab.label}
          </Link>
        );
      })}
    </nav>
  );
}

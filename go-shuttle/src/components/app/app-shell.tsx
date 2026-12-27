'use client';

import { AnimatePresence, motion } from 'motion/react';
import { useTranslations } from 'next-intl';
import { useState, type ReactNode } from 'react';
import { Link, usePathname, useRouter } from '@/i18n/navigation';
import type { Pathname } from '@/i18n/routing';
import { api } from '../api';
import { Logo } from '../brand/logo';
import { LanguageSwitcher } from '../site/language-switcher';
import { Icon, type IconName } from '../ui/icon';

export type NavItem = { href: Extract<Pathname, `/account${string}` | `/business${string}` | `/ops${string}`>; label: string; icon: IconName; badge?: number };

/** Sidebar layout for the portals and the control room. */
export function AppShell({ items, title, userName, children }: { items: NavItem[]; title: string; userName: string; children: ReactNode }) {
  const t = useTranslations('app');
  const pathname = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const root = items[0]?.href;

  const logout = async () => {
    await api('/api/auth/logout', { body: {} }).catch(() => {});
    router.push('/auth/login');
    router.refresh();
  };

  const nav = (
    <nav aria-label={t('menu')} className="flex-1 overflow-y-auto py-4" data-lenis-prevent>
      <ul className="space-y-0.5">
        {items.map((item) => {
          const active = item.href === root ? pathname === root : pathname.startsWith(item.href);
          return (
            <li key={item.href}>
              <Link
                href={item.href as '/ops'}
                onClick={() => setOpen(false)}
                aria-current={active ? 'page' : undefined}
                className={`relative flex items-center gap-3 px-5 py-2.5 text-[0.95rem] transition-colors ${active ? 'text-white' : 'text-white/65 hover:text-white'}`}
              >
                {active && <motion.span layoutId="nav-active" className="absolute inset-y-1 left-0 w-0.5 bg-royal-500" />}
                <Icon name={item.icon} size={19} />
                <span className="flex-1">{item.label}</span>
                {item.badge ? <span className="rounded-sm bg-royal-500 px-1.5 text-xs font-medium text-white">{item.badge}</span> : null}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );

  const footer = (
    <div className="border-t border-white/15 p-5 text-sm">
      <p className="truncate text-white">{userName}</p>
      <div className="mt-3 flex items-center justify-between gap-3">
        <button type="button" onClick={logout} className="text-white/65 underline-offset-4 hover:text-white hover:underline">
          {t('signOut')}
        </button>
        <LanguageSwitcher light />
      </div>
      <Link href="/" className="mt-3 block text-white/65 underline-offset-4 hover:text-white hover:underline">
        {t('website')}
      </Link>
    </div>
  );

  return (
    <div className="min-h-screen bg-mist lg:pl-64">
      <aside className="on-dark fixed inset-y-0 left-0 z-40 hidden w-64 flex-col bg-navy-950 lg:flex">
        <div className="border-b border-white/15 p-5">
          <Logo inverted />
          <p className="mt-1 text-sm text-white/55">{title}</p>
        </div>
        {nav}
        {footer}
      </aside>

      <header className="on-dark sticky top-0 z-40 flex h-16 items-center justify-between bg-navy-950 px-4 lg:hidden">
        <Logo inverted />
        <button type="button" className="grid size-11 place-items-center text-white" aria-expanded={open} onClick={() => setOpen((v) => !v)}>
          <span className="sr-only">{t('menu')}</span>
          <Icon name={open ? 'close' : 'menu'} size={24} />
        </button>
      </header>
      <AnimatePresence>
        {open && (
          <motion.div className="on-dark fixed inset-x-0 bottom-0 top-16 z-40 flex flex-col bg-navy-950 lg:hidden" initial={{ clipPath: 'inset(0 0 100% 0)' }} animate={{ clipPath: 'inset(0 0 0% 0)' }} exit={{ clipPath: 'inset(0 0 100% 0)' }} transition={{ duration: 0.45, ease: [0.76, 0, 0.24, 1] }}>
            {nav}
            {footer}
          </motion.div>
        )}
      </AnimatePresence>

      <main id="main" className="min-w-0 p-4 md:p-8">
        {children}
      </main>
    </div>
  );
}

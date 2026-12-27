'use client';

import { AnimatePresence, motion } from 'motion/react';
import { useLocale, useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';
import { Link, usePathname } from '@/i18n/navigation';
import { Logo } from '../brand/logo';
import { Magnetic } from '../motion/magnetic';
import { Icon } from '../ui/icon';
import { LanguageSwitcher } from './language-switcher';

export function Header({ accountHref }: { accountHref: '/account' | '/business' | '/ops' | '/driver' | null }) {
  const t = useTranslations('site.nav');
  const locale = useLocale();
  const pathname = usePathname();
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const [lastPath, setLastPath] = useState(pathname);
  if (lastPath !== pathname) {
    setLastPath(pathname);
    setOpen(false);
  }

  useEffect(() => {
    document.documentElement.style.overflow = open ? 'hidden' : '';
    return () => {
      document.documentElement.style.overflow = '';
    };
  }, [open]);

  const links = [
    { href: '/services', label: t('services') },
    { href: '/fleet', label: t('fleet') },
    { href: '/locations', label: t('locations') },
    { href: '/airport-transfers', label: t('airports') },
    { href: '/business-travel', label: t('business') },
  ] as const;

  const solid = scrolled && !open;
  const account = accountHref ? (accountHref === '/business' ? t('portal') : t('account')) : t('login');

  return (
    <header className={`fixed inset-x-0 top-0 z-50 transition-[background-color,box-shadow,backdrop-filter] duration-500 ${solid ? 'bg-white/88 shadow-[0_1px_0_var(--color-line)] backdrop-blur-xl' : 'on-dark bg-transparent'}`}>
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-3 focus:z-10 focus:rounded-full focus:bg-white focus:px-4 focus:py-2 focus:text-sm focus:font-bold focus:text-navy-900">
        {t('skip')}
      </a>
      <div className="wrap flex h-[4.5rem] items-center justify-between gap-4">
        <Link href="/" aria-label="GO-SHUTTLE" className="relative z-10 shrink-0">
          <Logo inverted={!solid} />
        </Link>
        <nav aria-label={t('menu')} className="hidden items-center gap-7 lg:flex">
          {links.map((l) => (
            <Link key={l.href} href={l.href} className={`relative py-2 text-[0.84rem] font-bold transition-colors after:absolute after:inset-x-0 after:bottom-0.5 after:h-px after:origin-right after:scale-x-0 after:bg-current after:transition-transform after:duration-500 after:ease-out-expo hover:after:origin-left hover:after:scale-x-100 ${solid ? 'text-navy-900' : 'text-white/85 hover:text-white'} ${pathname.startsWith(l.href) ? 'after:origin-left after:scale-x-100' : ''}`}>
              {l.label}
            </Link>
          ))}
        </nav>
        <div className="flex items-center gap-2 sm:gap-4">
          <span className="hidden sm:block">
            <LanguageSwitcher light={!solid} />
          </span>
          <Link href={accountHref ?? '/auth/login'} className={`hidden items-center gap-1.5 text-[0.84rem] font-bold md:inline-flex ${solid ? 'text-navy-900' : 'text-white'}`}>
            <Icon name="user" size={18} />
            {account}
          </Link>
          <Magnetic>
            <Link href="/booking" className={`btn btn-sm !min-h-10 !px-4 sm:!px-5 ${solid ? 'btn-primary' : 'btn-light'}`}>
              {t('book')}
            </Link>
          </Magnetic>
          <button type="button" className={`relative z-10 -mr-2 grid size-11 place-items-center rounded-full lg:hidden ${solid ? 'text-navy-900' : 'text-white'}`} aria-expanded={open} aria-controls="mobile-menu" onClick={() => setOpen((v) => !v)}>
            <span className="sr-only">{t('menu')}</span>
            <Icon name={open ? 'close' : 'menu'} size={24} />
          </button>
        </div>
      </div>
      <AnimatePresence>
        {open && (
          <motion.div id="mobile-menu" className="on-dark fixed inset-0 -z-0 flex flex-col bg-navy-950 px-5 pb-10 pt-24 text-white lg:hidden" initial={{ clipPath: 'inset(0 0 100% 0)' }} animate={{ clipPath: 'inset(0 0 0% 0)' }} exit={{ clipPath: 'inset(0 0 100% 0)' }} transition={{ duration: 0.5, ease: [0.65, 0, 0.35, 1] }} data-lenis-prevent>
            <nav aria-label={t('menu')} className="flex flex-1 flex-col gap-1 overflow-auto">
              {[...links, { href: '/faq', label: t('faq') } as const, { href: '/contact', label: t('contact') } as const].map((l, i) => (
                <motion.div key={l.href} initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.12 + i * 0.04 }}>
                  <Link href={l.href} onClick={() => setOpen(false)} className="block border-b border-white/10 py-3.5 text-2xl font-bold">
                    {l.label}
                  </Link>
                </motion.div>
              ))}
            </nav>
            <div className="flex items-center justify-between gap-4 pt-6">
              <Link href={accountHref ?? '/auth/login'} className="btn btn-ghost-light btn-sm" onClick={() => setOpen(false)}>
                {account}
              </Link>
              <LanguageSwitcher light key={locale} />
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}

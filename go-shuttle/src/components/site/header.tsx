'use client';

import { AnimatePresence, motion } from 'motion/react';
import { useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';
import { Link, usePathname } from '@/i18n/navigation';
import { Magnetic } from '../motion/effects';
import { Logo } from '../brand/logo';
import { Icon } from '../ui/icon';
import { LanguageSwitcher } from './language-switcher';

export function Header({ accountHref }: { accountHref: '/account' | '/business' | '/ops' | '/driver' | null }) {
  const t = useTranslations('site.nav');
  const pathname = usePathname();
  const [solid, setSolid] = useState(false);
  const [open, setOpen] = useState(false);
  // The booking pages start with a light background, so the header is solid from the top.
  const lightPage = pathname.startsWith('/booking') || pathname.startsWith('/track');

  useEffect(() => {
    const onScroll = () => setSolid(window.scrollY > 24);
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

  const light = (solid || lightPage) && !open;
  const account = accountHref ? (accountHref === '/business' ? t('portal') : t('account')) : t('login');

  return (
    <header className={`fixed inset-x-0 top-0 z-50 border-b transition-[background-color,border-color] duration-500 ${light ? 'border-line bg-white' : 'on-dark border-white/20 bg-transparent'}`}>
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-3 focus:z-10 focus:rounded-md focus:bg-white focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-navy-900">
        {t('skip')}
      </a>
      <div className="wrap flex h-[4.5rem] items-center justify-between gap-6">
        <Link href="/" aria-label="GO-SHUTTLE" className="relative z-10 shrink-0">
          <Logo inverted={!light} />
        </Link>
        <nav aria-label={t('menu')} className={`hidden items-center gap-8 text-[0.95rem] xl:flex ${light ? 'text-navy-900' : 'text-white'}`}>
          {links.map((l) => (
            <Link key={l.href} href={l.href} className={`relative py-1 after:absolute after:inset-x-0 after:bottom-0 after:h-px after:origin-right after:scale-x-0 after:bg-current after:transition-transform after:duration-500 after:ease-out-expo hover:after:origin-left hover:after:scale-x-100 ${pathname.startsWith(l.href) ? 'after:origin-left after:scale-x-100' : ''}`}>
              {l.label}
            </Link>
          ))}
        </nav>
        <div className="flex items-center gap-3 sm:gap-6">
          <span className="hidden sm:block">
            <LanguageSwitcher light={!light} />
          </span>
          <Link href={accountHref ?? '/auth/login'} className={`hidden text-[0.95rem] md:block ${light ? 'text-navy-900' : 'text-white'}`}>
            {account}
          </Link>
          <Magnetic>
            <Link href="/booking" className={`btn btn-sm !px-4 sm:!px-5 ${light ? 'btn-primary' : 'btn-light'}`}>
              {t('book')}
            </Link>
          </Magnetic>
          <button type="button" className={`relative z-10 -mr-2 grid size-11 place-items-center xl:hidden ${light ? 'text-navy-900' : 'text-white'}`} aria-expanded={open} aria-controls="mobile-menu" onClick={() => setOpen((v) => !v)}>
            <span className="sr-only">{t('menu')}</span>
            <Icon name={open ? 'close' : 'menu'} size={24} />
          </button>
        </div>
      </div>
      <AnimatePresence>
        {open && (
          <motion.div id="mobile-menu" className="on-dark fixed inset-0 -z-0 flex flex-col bg-navy-950 px-5 pb-8 pt-24 text-white xl:hidden" initial={{ clipPath: 'inset(0 0 100% 0)' }} animate={{ clipPath: 'inset(0 0 0% 0)' }} exit={{ clipPath: 'inset(0 0 100% 0)' }} transition={{ duration: 0.65, ease: [0.76, 0, 0.24, 1] }} data-lenis-prevent>
            <nav aria-label={t('menu')} className="flex flex-1 flex-col overflow-auto">
              {[...links, { href: '/faq', label: t('faq') } as const, { href: '/contact', label: t('contact') } as const].map((l, i) => (
                <div key={l.href} className="overflow-hidden border-b border-white/15">
                  <motion.div initial={{ y: '110%' }} animate={{ y: 0 }} transition={{ delay: 0.25 + i * 0.045, duration: 0.7, ease: [0.16, 1, 0.3, 1] }}>
                    <Link href={l.href} onClick={() => setOpen(false)} className="block py-3 text-3xl font-medium tracking-tight">
                      {l.label}
                    </Link>
                  </motion.div>
                </div>
              ))}
            </nav>
            <div className="flex items-center justify-between gap-4 pt-6">
              <Link href={accountHref ?? '/auth/login'} className="btn btn-ghost-light btn-sm" onClick={() => setOpen(false)}>
                {account}
              </Link>
              <LanguageSwitcher light />
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}

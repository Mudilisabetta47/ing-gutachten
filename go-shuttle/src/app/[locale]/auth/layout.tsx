import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { Logo } from '@/components/brand/logo';
import { Frame } from '@/components/media/frame';
import { LanguageSwitcher } from '@/components/site/language-switcher';
import { Link } from '@/i18n/navigation';
import { media } from '@/server/content/media';

export const metadata: Metadata = { robots: { index: false } };

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="grid min-h-screen lg:grid-cols-[1fr_1.1fr]">
      <div className="hidden lg:block">
        <Frame src={media('interior.jpg', 'hero.jpg')} alt="" sizes="50vw" priority className="sticky top-0 h-screen" />
      </div>
      <div className="flex flex-col px-5 py-6 md:px-12">
        <div className="flex items-center justify-between">
          <Link href="/" aria-label="GO-SHUTTLE">
            <Logo />
          </Link>
          <LanguageSwitcher />
        </div>
        <main id="main" className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center py-10">
          {children}
        </main>
      </div>
    </div>
  );
}

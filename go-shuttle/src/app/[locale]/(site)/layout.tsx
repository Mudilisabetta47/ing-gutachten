import type { ReactNode } from 'react';
import { PageTransition } from '@/components/motion/page-transition';
import { CookieNotice } from '@/components/site/cookie-notice';
import { Footer } from '@/components/site/footer';
import { Header } from '@/components/site/header';
import { currentSession } from '@/server/auth/current';
import { isStaff } from '@/server/auth/permissions';

export default async function SiteLayout({ children }: { children: ReactNode }) {
  const session = await currentSession().catch(() => null);
  const role = session?.user.role;
  const accountHref = !role ? null : isStaff(role) ? '/ops' : role === 'driver' ? '/driver' : session?.user.company ? '/business' : '/account';
  return (
    <>
      <Header accountHref={accountHref} />
      <main id="main">
        <PageTransition>{children}</PageTransition>
      </main>
      <Footer />
      <CookieNotice />
    </>
  );
}

import { getTranslations, setRequestLocale } from 'next-intl/server';
import { TwoFactorForm } from '@/components/app/auth-forms';
import { redirect } from '@/i18n/navigation';
import { currentSession } from '@/server/auth/current';
import { isStaff } from '@/server/auth/permissions';
import { needsSecondFactor } from '@/server/auth/session';

export default async function Page({ params }: { params: Promise<{ locale: 'de' | 'en' }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const session = await currentSession();
  if (!session) redirect({ href: '/auth/login', locale });
  const { role } = session!.user;
  const home = isStaff(role) ? '/ops' : role === 'driver' ? '/driver' : session!.user.company ? '/business' : '/account';
  const factor = needsSecondFactor(session!);
  if (!factor) redirect({ href: home, locale });
  const t = await getTranslations('auth');
  return (
    <>
      <h1 className="h2 mb-6">{t('twoFactor')}</h1>
      <TwoFactorForm enroll={factor === 'enroll'} home={home} />
    </>
  );
}

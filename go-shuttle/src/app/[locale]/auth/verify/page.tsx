import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { VerifyForm } from '@/components/app/auth-forms';

export const metadata: Metadata = { referrer: 'no-referrer' };

export default async function Page({ params, searchParams }: { params: Promise<{ locale: 'de' | 'en' }>; searchParams: Promise<{ token?: string }> }) {
  setRequestLocale((await params).locale);
  const t = await getTranslations('auth');
  const { token = '' } = await searchParams;
  return (
    <>
      <h1 className="h2 mb-8">{t('verify')}</h1>
      <VerifyForm token={token} />
    </>
  );
}

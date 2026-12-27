import { getTranslations, setRequestLocale } from 'next-intl/server';
import { RegisterForm } from '@/components/app/auth-forms';

export default async function Page({ params }: { params: Promise<{ locale: 'de' | 'en' }> }) {
  setRequestLocale((await params).locale);
  const t = await getTranslations('auth');
  return (
    <>
      <h1 className="h2">{t('register')}</h1>
      <p className="mb-8 mt-3 text-muted">{t('registerLead')}</p>
      <RegisterForm />
    </>
  );
}

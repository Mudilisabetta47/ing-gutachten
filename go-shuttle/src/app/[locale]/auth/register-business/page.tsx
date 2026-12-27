import { getTranslations, setRequestLocale } from 'next-intl/server';
import { RegisterBusinessForm } from '@/components/app/auth-forms';

export default async function Page({ params }: { params: Promise<{ locale: 'de' | 'en' }> }) {
  setRequestLocale((await params).locale);
  const t = await getTranslations('auth');
  return (
    <>
      <h1 className="h2">{t('registerBusiness')}</h1>
      <p className="mb-8 mt-3 text-muted">{t('registerBusinessLead')}</p>
      <RegisterBusinessForm />
    </>
  );
}

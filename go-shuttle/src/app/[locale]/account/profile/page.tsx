import { eq } from 'drizzle-orm';
import { getTranslations } from 'next-intl/server';
import { PageTitle } from '@/components/app/ui';
import { ProfileForms } from '@/components/portal/account-forms';
import { requirePage } from '@/server/auth/guard';
import { getDb } from '@/server/db';
import { users } from '@/server/db/schema';

export default async function Page({ params }: { params: Promise<{ locale: 'de' | 'en' }> }) {
  const { locale } = await params;
  const session = await requirePage(locale, 'account.access');
  const t = await getTranslations('account');
  const [user] = await getDb().select().from(users).where(eq(users.id, session.user.id));
  return (
    <>
      <PageTitle title={t('nav.profile')} />
      <ProfileForms user={{ firstName: user!.firstName, lastName: user!.lastName, phone: user!.phone ?? '', locale: user!.locale, email: user!.email }} />
    </>
  );
}

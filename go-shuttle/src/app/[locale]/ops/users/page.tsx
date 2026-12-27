import { inArray } from 'drizzle-orm';
import { getTranslations } from 'next-intl/server';
import { PageTitle } from '@/components/app/ui';
import { StaffSecurity } from '@/components/ops/misc-actions';
import { requirePage } from '@/server/auth/guard';
import { getDb } from '@/server/db';
import { users } from '@/server/db/schema';
import { ResourceSection } from '@/server/resources/page';

export default async function Page({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const session = await requirePage(locale, 'ops.users');
  const t = await getTranslations('ops.nav');
  const staff = await getDb().select().from(users).where(inArray(users.role, ['admin', 'dispatcher', 'driver'])).orderBy(users.lastName);
  return (
    <>
      <PageTitle title={t('users')} />
      <div className="space-y-6">
        <ResourceSection name="staff" role={session.user.role} />
        <StaffSecurity staff={staff.filter((u) => u.id !== session.user.id).map((u) => ({ id: u.id, name: `${u.firstName} ${u.lastName} (${u.email})`, enabled: Boolean(u.totpEnabledAt) }))} />
      </div>
    </>
  );
}

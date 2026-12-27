import { getTranslations } from 'next-intl/server';
import { PageTitle } from '@/components/app/ui';
import { requirePage } from '@/server/auth/guard';
import { ResourceSection } from '@/server/resources/page';

export default async function Page({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const session = await requirePage(locale, 'ops.fleet');
  const t = await getTranslations('ops.nav');
  return (
    <>
      <PageTitle title={t('fleet')} />
      <div className="space-y-6">
        <ResourceSection name="vehicles" role={session.user.role} />
        <ResourceSection name="damageReports" role={session.user.role} />
        <ResourceSection name="complianceRules" role={session.user.role} />
      </div>
    </>
  );
}

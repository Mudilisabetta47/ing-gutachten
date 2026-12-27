import { asc, eq } from 'drizzle-orm';
import { getTranslations } from 'next-intl/server';
import { PageTitle } from '@/components/app/ui';
import { TeamManager } from '@/components/portal/business-forms';
import { companyCan } from '@/server/auth/permissions';
import { listMembers } from '@/server/business/service';
import { requireCompanyPage } from '@/server/business/page';
import { getDb } from '@/server/db';
import { costCenters, passengers } from '@/server/db/schema';

export default async function Page({ params }: { params: Promise<{ locale: 'de' | 'en' }> }) {
  const { locale } = await params;
  const { session, company } = await requireCompanyPage(locale, 'employees.manage');
  const t = await getTranslations('business');
  const db = getDb();
  const canMembers = companyCan(company.role, 'members.manage');
  const [members, people, centers] = await Promise.all([
    canMembers ? listMembers(company.id) : Promise.resolve([]),
    db.select().from(passengers).where(eq(passengers.companyId, company.id)).orderBy(asc(passengers.lastName)),
    db.select().from(costCenters).where(eq(costCenters.companyId, company.id)).orderBy(asc(costCenters.code)),
  ]);
  return (
    <>
      <PageTitle title={t('nav.team')} />
      <TeamManager
        selfId={session.user.id}
        canManageMembers={canMembers}
        canManageCenters={companyCan(company.role, 'costcenters.manage')}
        members={members.map((m) => ({ userId: m.userId, name: `${m.firstName} ${m.lastName}`, email: m.email, role: m.role, requiresApproval: m.requiresApproval, active: m.active, costCenterId: m.costCenterId, activated: m.activated }))}
        passengers={people.map((p) => ({ id: p.id, name: `${p.firstName} ${p.lastName}`, contact: [p.email, p.phone].filter(Boolean).join(' · ') }))}
        centers={centers.map(({ id, code, name, active }) => ({ id, code, name, active }))}
      />
    </>
  );
}

import { and, asc, eq } from 'drizzle-orm';
import { getTranslations } from 'next-intl/server';
import { PageTitle, Panel } from '@/components/app/ui';
import { ApprovalList } from '@/components/portal/business-forms';
import { requireCompanyPage } from '@/server/business/page';
import { getDb } from '@/server/db';
import { bookings } from '@/server/db/schema';
import { formatMoney } from '@/shared/money';
import { formatDateTime } from '@/shared/time';

export default async function Page({ params }: { params: Promise<{ locale: 'de' | 'en' }> }) {
  const { locale } = await params;
  const { company } = await requireCompanyPage(locale, 'bookings.approve');
  const t = await getTranslations('business');
  const rows = await getDb().select().from(bookings).where(and(eq(bookings.companyId, company.id), eq(bookings.status, 'pending_approval'))).orderBy(asc(bookings.pickupAt));
  return (
    <>
      <PageTitle title={t('nav.approvals')} />
      <Panel>
        <ApprovalList items={rows.map((b) => ({ id: b.id, reference: b.reference, when: formatDateTime(b.pickupAt, locale), route: `${b.pickup.address} → ${b.dropoff?.address ?? `${b.durationHours} h`}`, requester: b.contactName, price: b.grossCents != null ? formatMoney(b.grossCents, locale) : '—' }))} />
      </Panel>
    </>
  );
}

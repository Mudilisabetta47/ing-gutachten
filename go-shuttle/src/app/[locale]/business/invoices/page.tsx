import { desc, eq } from 'drizzle-orm';
import { getTranslations } from 'next-intl/server';
import { PageTitle, Panel } from '@/components/app/ui';
import { InvoiceTable } from '@/components/portal/invoice-table';
import { requireCompanyPage } from '@/server/business/page';
import { getDb } from '@/server/db';
import { invoices } from '@/server/db/schema';

export default async function Page({ params }: { params: Promise<{ locale: 'de' | 'en' }> }) {
  const { locale } = await params;
  const { company } = await requireCompanyPage(locale, 'invoices.view');
  const t = await getTranslations('business');
  const rows = await getDb().select().from(invoices).where(eq(invoices.companyId, company.id)).orderBy(desc(invoices.issuedAt));
  return (
    <>
      <PageTitle title={t('nav.invoices')} />
      <Panel>
        <InvoiceTable rows={rows} locale={locale} />
      </Panel>
    </>
  );
}

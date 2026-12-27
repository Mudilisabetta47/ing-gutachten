import { getTranslations } from 'next-intl/server';
import { PageTitle, Panel } from '@/components/app/ui';
import { InvoiceTable } from '@/components/portal/invoice-table';
import { myInvoices } from '@/server/account/queries';
import { requirePage } from '@/server/auth/guard';

export default async function Page({ params }: { params: Promise<{ locale: 'de' | 'en' }> }) {
  const { locale } = await params;
  const session = await requirePage(locale, 'account.access');
  const t = await getTranslations('account');
  return (
    <>
      <PageTitle title={t('nav.invoices')} />
      <Panel>
        <InvoiceTable rows={await myInvoices(session.user.id)} locale={locale} />
      </Panel>
    </>
  );
}

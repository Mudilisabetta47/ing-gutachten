import { getTranslations } from 'next-intl/server';
import { PageTitle } from '@/components/app/ui';
import { SupportForms } from '@/components/portal/account-forms';
import { myTickets } from '@/server/account/queries';
import { requirePage } from '@/server/auth/guard';
import { formatDateTime } from '@/shared/time';

export default async function Page({ params }: { params: Promise<{ locale: 'de' | 'en' }> }) {
  const { locale } = await params;
  const session = await requirePage(locale, 'account.access');
  const t = await getTranslations('account');
  const tickets = await myTickets(session.user.id);
  return (
    <>
      <PageTitle title={t('nav.support')} />
      <SupportForms
        tickets={tickets.map((ticket) => ({
          id: ticket.id,
          subject: ticket.subject,
          status: ticket.status,
          messages: ticket.messages.map((m) => ({ id: m.id, body: m.body, fromStaff: m.fromStaff, at: formatDateTime(m.createdAt, locale) })),
        }))}
      />
    </>
  );
}

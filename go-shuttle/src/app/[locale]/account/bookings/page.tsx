import { getTranslations } from 'next-intl/server';
import { PageTitle, Panel } from '@/components/app/ui';
import { BookingsTable } from '@/components/portal/bookings-table';
import { myBookings } from '@/server/account/queries';
import { requirePage } from '@/server/auth/guard';

export default async function Page({ params }: { params: Promise<{ locale: 'de' | 'en' }> }) {
  const { locale } = await params;
  const session = await requirePage(locale, 'account.access');
  const t = await getTranslations('account');
  return (
    <>
      <PageTitle title={t('nav.bookings')} />
      <Panel>
        <BookingsTable rows={(await myBookings(session.user.id)).map((booking) => ({ booking }))} base="/account/bookings/[reference]" locale={locale} empty={t('noPast')} />
      </Panel>
    </>
  );
}

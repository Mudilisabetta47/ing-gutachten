import { getTranslations } from 'next-intl/server';
import { PageTitle, Panel } from '@/components/app/ui';
import { BookingsTable } from '@/components/portal/bookings-table';
import { Link } from '@/i18n/navigation';
import { claimGuestBookings, myBookings } from '@/server/account/queries';
import { requirePage } from '@/server/auth/guard';

export default async function AccountPage({ params }: { params: Promise<{ locale: 'de' | 'en' }> }) {
  const { locale } = await params;
  const session = await requirePage(locale, 'account.access');
  const t = await getTranslations('account');
  if (session.user.emailVerified) await claimGuestBookings(session.user.id, session.user.email);
  const all = await myBookings(session.user.id);
  const now = new Date().getTime();
  const open = (b: (typeof all)[number]) => !['cancelled', 'completed', 'rejected'].includes(b.status) && b.pickupAt.getTime() > now - 6 * 3600_000;
  return (
    <>
      <PageTitle title={t('hello', { name: session.user.firstName })}>
        <Link href="/booking" className="btn btn-primary">
          {t('newRide')}
        </Link>
      </PageTitle>
      {!session.user.emailVerified && <p className="mb-4 border-l-2 border-warn bg-warn/10 p-3 text-sm text-warn">{t('unverified')}</p>}
      <Panel title={t('upcoming')}>
        <BookingsTable rows={all.filter(open).reverse().map((booking) => ({ booking }))} base="/account/bookings/[reference]" locale={locale} empty={t('noUpcoming')} />
      </Panel>
      <Panel title={t('past')} className="mt-6">
        <BookingsTable rows={all.filter((b) => !open(b)).slice(0, 10).map((booking) => ({ booking }))} base="/account/bookings/[reference]" locale={locale} empty={t('noPast')} />
      </Panel>
    </>
  );
}

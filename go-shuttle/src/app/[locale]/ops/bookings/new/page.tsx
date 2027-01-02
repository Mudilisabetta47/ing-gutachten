import { asc, eq } from 'drizzle-orm';
import { getTranslations } from 'next-intl/server';
import { BookingFlow } from '@/components/booking/booking-flow';
import { PageTitle } from '@/components/app/ui';
import { Link } from '@/i18n/navigation';
import { requirePage } from '@/server/auth/guard';
import { bookingFlowProps } from '@/server/booking/flow-props';
import { getDb } from '@/server/db';
import { companies } from '@/server/db/schema';

export default async function Page({ params, searchParams }: { params: Promise<{ locale: 'de' | 'en' }>; searchParams: Promise<{ company?: string }> }) {
  const { locale } = await params;
  await requirePage(locale, 'ops.bookings');
  const t = await getTranslations('ops.bookings');
  const list = await getDb().select({ id: companies.id, name: companies.name }).from(companies).where(eq(companies.status, 'active')).orderBy(asc(companies.name));
  const { company } = await searchParams;
  const selected = list.find((c) => c.id === company) ?? null;
  const tab = (active: boolean) => `btn btn-sm ${active ? 'btn-dark' : 'btn-secondary'}`;
  return (
    <>
      <PageTitle title={t('newBooking')} />
      <p className="mb-3 text-sm text-muted">{t('opsNote')}</p>
      <nav aria-label={t('customer')} className="mb-4 flex flex-wrap gap-2">
        <Link href="/ops/bookings/new" className={tab(!selected)} aria-current={!selected ? 'page' : undefined}>
          {t('privateCustomer')}
        </Link>
        {list.map((c) => (
          <Link key={c.id} href={{ pathname: '/ops/bookings/new', query: { company: c.id } }} className={tab(selected?.id === c.id)} aria-current={selected?.id === c.id ? 'page' : undefined}>
            {c.name}
          </Link>
        ))}
      </nav>
      <div className="panel [&>div]:!px-4 [&>div]:!pt-6 md:[&>div]:!px-8">
        <BookingFlow key={selected?.id ?? 'private'} {...await bookingFlowProps(locale, selected?.id)} context="ops" apiQuery={selected ? `?company=${selected.id}` : ''} />
      </div>
    </>
  );
}

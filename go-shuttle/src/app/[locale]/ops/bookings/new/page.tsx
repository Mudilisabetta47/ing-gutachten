import { getTranslations } from 'next-intl/server';
import { BookingFlow } from '@/components/booking/booking-flow';
import { PageTitle } from '@/components/app/ui';
import { requirePage } from '@/server/auth/guard';
import { bookingFlowProps } from '@/server/booking/flow-props';

export default async function Page({ params }: { params: Promise<{ locale: 'de' | 'en' }> }) {
  const { locale } = await params;
  await requirePage(locale, 'ops.bookings');
  const t = await getTranslations('ops.bookings');
  return (
    <>
      <PageTitle title={t('newBooking')} />
      <p className="mb-3 text-sm text-muted">{t('opsNote')}</p>
      <div className="panel [&>div]:!px-4 [&>div]:!pt-6 md:[&>div]:!px-8">
        <BookingFlow {...await bookingFlowProps(locale)} context="ops" />
      </div>
    </>
  );
}

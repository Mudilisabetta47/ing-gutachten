import { BookingFlow } from '@/components/booking/booking-flow';
import { bookingFlowProps } from '@/server/booking/flow-props';
import { requireCompanyPage } from '@/server/business/page';

export default async function Page({ params }: { params: Promise<{ locale: 'de' | 'en' }> }) {
  const { locale } = await params;
  await requireCompanyPage(locale, 'book');
  return (
    <div className="panel -m-0 [&>div]:!px-4 [&>div]:!pt-6 md:[&>div]:!px-8">
      <BookingFlow {...await bookingFlowProps(locale)} context="business" />
    </div>
  );
}

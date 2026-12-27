import { notFound } from 'next/navigation';
import { BookingStatusView } from '@/components/booking/booking-status';
import { actorFromSession } from '@/server/booking/context';
import { getBookingByReference } from '@/server/booking/service';
import { bookingView } from '@/server/booking/view';
import { requireCompanyPage } from '@/server/business/page';

export default async function Page({ params, searchParams }: { params: Promise<{ locale: 'de' | 'en'; reference: string }>; searchParams: Promise<{ checkout?: string }> }) {
  const { locale, reference } = await params;
  const { session } = await requireCompanyPage(locale);
  const booking = await getBookingByReference(reference, actorFromSession(session)).catch(() => null);
  if (!booking) notFound();
  return (
    <div className="panel p-5 md:p-8">
      <BookingStatusView view={await bookingView(booking, locale)} token={null} checkout={(await searchParams).checkout ?? null} />
    </div>
  );
}

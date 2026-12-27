import type { Metadata } from 'next';
import { setRequestLocale } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { BookingStatusView } from '@/components/booking/booking-status';
import { actorFromSession } from '@/server/booking/context';
import { getBookingByReference } from '@/server/booking/service';
import { bookingView } from '@/server/booking/view';
import { currentSession } from '@/server/auth/current';
import { needsSecondFactor } from '@/server/auth/session';

export const metadata: Metadata = { robots: { index: false }, referrer: 'no-referrer' };

export default async function BookingStatusPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: 'de' | 'en'; reference: string }>;
  searchParams: Promise<{ token?: string; checkout?: string }>;
}) {
  const [{ locale, reference }, { token, checkout }] = await Promise.all([params, searchParams]);
  setRequestLocale(locale);
  let session = await currentSession();
  if (session && needsSecondFactor(session)) session = null;
  const booking = await getBookingByReference(reference, actorFromSession(session), token).catch(() => null);
  if (!booking) notFound();
  const view = await bookingView(booking, locale);
  return (
    <div className="wrap pb-24 pt-32">
      <BookingStatusView view={view} token={token ?? null} checkout={checkout ?? null} showAccountHint={!session} />
    </div>
  );
}

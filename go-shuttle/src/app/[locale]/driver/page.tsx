import { and, desc, eq, isNull } from 'drizzle-orm';
import { getTranslations } from 'next-intl/server';
import { ShiftClock } from '@/components/driver/duty-forms';
import { statusTone } from '@/components/ui/status-badge';
import { Link } from '@/i18n/navigation';
import { requirePage } from '@/server/auth/guard';
import { getDb } from '@/server/db';
import { timeEntries } from '@/server/db/schema';
import { driverForUser, driverRides } from '@/server/rides/service';
import { addDays, berlinDayStart, berlinParts, formatDateTime, formatTime } from '@/shared/time';

export default async function Page({ params }: { params: Promise<{ locale: 'de' | 'en' }> }) {
  const { locale } = await params;
  const session = await requirePage(locale, 'driver.access');
  const driver = await driverForUser(session.user.id);
  const t = await getTranslations('driver');
  const c = await getTranslations('common');
  const today = berlinParts(new Date()).isoDate;
  const [rows, [open]] = await Promise.all([
    driverRides(driver.id, berlinDayStart(addDays(today, -1)), berlinDayStart(addDays(today, 7))),
    getDb().select().from(timeEntries).where(and(eq(timeEntries.driverId, driver.id), isNull(timeEntries.clockOutAt))).orderBy(desc(timeEntries.clockInAt)).limit(1),
  ]);
  const tomorrow = berlinDayStart(addDays(today, 1));
  // Unfinished rides from yesterday stay visible until they are completed.
  const current = rows.filter((r) => r.ride.pickupAt < tomorrow && (r.ride.status !== 'completed' || r.ride.pickupAt >= berlinDayStart(today)));
  const upcoming = rows.filter((r) => r.ride.pickupAt >= tomorrow);

  const list = (items: typeof rows) => (
    <ul className="space-y-2">
      {items.map(({ ride, booking, plate, model }) => (
        <li key={ride.id}>
          <Link href={{ pathname: '/driver/rides/[id]', params: { id: ride.id } }} className="block border border-line bg-white p-4 active:bg-mist">
            <span className="flex items-center justify-between gap-3">
              <span className="text-2xl font-medium tracking-tight">{formatTime(ride.pickupAt, locale)}</span>
              <span className={`badge ${statusTone(ride.status)}`}>{c(`rideStatus.${ride.status}`)}</span>
            </span>
            <span className="mt-1 block font-medium">{booking.passengerName ?? booking.contactName}</span>
            <span className="mt-1 block text-sm">{ride.pickup.address}</span>
            <span className="block text-sm text-muted">→ {ride.dropoff?.address ?? `${booking.durationHours} h`}</span>
            <span className="mt-2 block text-xs text-muted">
              {formatDateTime(ride.pickupAt, locale)} · {booking.reference}
              {plate && ` · ${plate} ${model}`}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );

  return (
    <>
      <ShiftClock since={open ? formatDateTime(open.clockInAt, locale) : null} />
      <h1 className="text-2xl font-medium">{t('today')}</h1>
      {current.length ? list(current) : <p className="text-muted">{t('noRides')}</p>}
      {upcoming.length > 0 && (
        <>
          <h2 className="pt-4 text-xl font-medium">{t('upcoming')}</h2>
          {list(upcoming)}
        </>
      )}
    </>
  );
}

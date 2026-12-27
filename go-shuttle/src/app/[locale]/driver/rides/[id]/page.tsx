import { getTranslations } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { LocationSharing } from '@/components/driver/location';
import { RideControls } from '@/components/driver/ride-controls';
import { Icon } from '@/components/ui/icon';
import { requirePage } from '@/server/auth/guard';
import { getActiveExtras } from '@/server/content/queries';
import { driverForUser, driverRide } from '@/server/rides/service';
import { LIVE_STATUSES } from '@/server/tracking';
import { formatDateTime } from '@/shared/time';

const directions = (lat: number, lng: number) => `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}&travelmode=driving`;

export default async function Page({ params }: { params: Promise<{ locale: 'de' | 'en'; id: string }> }) {
  const { locale, id } = await params;
  const session = await requirePage(locale, 'driver.access');
  const driver = await driverForUser(session.user.id);
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const data = await driverRide(id, driver.id).catch(() => null);
  if (!data || data.ride.status === 'cancelled' || data.ride.status === 'unassigned') notFound();
  const { ride, booking, vehicle } = data;
  const t = await getTranslations('driver');
  const extraDefs = await getActiveExtras();
  const phone = booking.passengerPhone || booking.contactPhone;
  const details: [string, string | null][] = [
    [t('passenger'), `${booking.passengerName ?? booking.contactName} · ${booking.passengerCount} P · ${booking.luggageCount} G`],
    [t('flight'), booking.flightNumber],
    [t('extras'), booking.extras.map((e) => `${e.quantity}× ${extraDefs.find((x) => x.code === e.code)?.name[locale] ?? e.code}`).join(', ') || null],
    [t('wishes'), booking.wishes],
  ];

  return (
    <>
      <header>
        <p className="text-sm text-muted">{booking.reference}</p>
        <h1 className="text-2xl font-medium">{formatDateTime(ride.pickupAt, locale)}</h1>
      </header>
      <section className="space-y-3 border border-line bg-white p-4">
        <div>
          <p className="font-medium">{ride.pickup.address}</p>
          {ride.stops.map((s) => (
            <p key={s.address} className="text-sm">
              + {s.address}
            </p>
          ))}
          <p className="text-muted">→ {ride.dropoff?.address ?? `${booking.durationHours} h`}</p>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <a className="btn btn-dark" href={directions(ride.pickup.lat, ride.pickup.lng)} target="_blank" rel="noopener">
            <Icon name="navigation" size={18} /> {t('navigate')}
          </a>
          {ride.dropoff && (
            <a className="btn btn-secondary" href={directions(ride.dropoff.lat, ride.dropoff.lng)} target="_blank" rel="noopener">
              {t('navigateDrop')}
            </a>
          )}
        </div>
      </section>
      <dl className="border border-line bg-white px-4">
        {details.filter(([, v]) => v).map(([k, v]) => (
          <div key={k} className="border-b border-line py-3 last:border-0">
            <dt className="text-xs text-muted">{k}</dt>
            <dd>{v}</dd>
          </div>
        ))}
      </dl>
      {ride.status !== 'completed' && phone && (
        <a className="btn btn-secondary w-full" href={`tel:${phone.replace(/[^+0-9]/g, '')}`}>
          <Icon name="phone" size={18} /> {t('call')}
        </a>
      )}
      {LIVE_STATUSES.includes(ride.status) && <LocationSharing rideId={ride.id} />}
      <RideControls rideId={ride.id} status={ride.status as 'assigned'} odometer={vehicle?.odometerKm ?? 0} waitingMinutes={ride.waitingMinutes} />
    </>
  );
}

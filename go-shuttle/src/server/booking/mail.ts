import { formatMoney } from '@/shared/money';
import { formatDateTime } from '@/shared/time';
import { env } from '../env';
import type { bookings } from '../db/schema';

export function bookingUrl(booking: { reference: string; locale: string }, token?: string | null) {
  const path = booking.locale === 'de' ? `/buchung/${booking.reference}` : `/${booking.locale}/booking/${booking.reference}`;
  return `${env().APP_URL}${path}${token ? `?token=${token}` : ''}`;
}

export function bookingMailData(booking: typeof bookings.$inferSelect, token?: string | null) {
  return {
    name: booking.contactName,
    reference: booking.reference,
    when: formatDateTime(booking.pickupAt, booking.locale),
    from: booking.pickup.address,
    to: booking.dropoff?.address ?? (booking.durationHours ? `${booking.durationHours} h` : ''),
    price: booking.grossCents != null ? formatMoney(booking.grossCents, booking.locale) : '',
    url: bookingUrl(booking, token),
  };
}

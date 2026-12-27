import { and, asc, eq, gte } from 'drizzle-orm';
import { getTranslations } from 'next-intl/server';
import { requirePage } from '@/server/auth/guard';
import { getDb } from '@/server/db';
import { shifts, vehicles } from '@/server/db/schema';
import { driverForUser } from '@/server/rides/service';
import { formatDate, formatTime } from '@/shared/time';

export default async function Page({ params }: { params: Promise<{ locale: 'de' | 'en' }> }) {
  const { locale } = await params;
  const session = await requirePage(locale, 'driver.access');
  const driver = await driverForUser(session.user.id);
  const t = await getTranslations('driver');
  const rows = await getDb().select({ s: shifts, plate: vehicles.plate }).from(shifts).leftJoin(vehicles, eq(vehicles.id, shifts.vehicleId)).where(and(eq(shifts.driverId, driver.id), gte(shifts.endsAt, new Date()))).orderBy(asc(shifts.startsAt)).limit(30);
  return (
    <>
      <h1 className="text-2xl font-medium">{t('schedule')}</h1>
      {rows.length === 0 && <p className="text-muted">{t('noShifts')}</p>}
      <ul className="border-t border-navy-900">
        {rows.map(({ s, plate }) => (
          <li key={s.id} className="flex justify-between gap-4 border-b border-line bg-white px-3 py-3">
            <span className="font-medium">{formatDate(s.startsAt, locale)}</span>
            <span className="text-right">
              {formatTime(s.startsAt, locale)} – {formatTime(s.endsAt, locale)}
              {plate && <span className="block text-sm text-muted">{plate}</span>}
            </span>
          </li>
        ))}
      </ul>
    </>
  );
}

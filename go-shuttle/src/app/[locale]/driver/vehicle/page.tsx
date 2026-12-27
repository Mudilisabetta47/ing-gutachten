import { and, asc, eq, gte, lte, ne } from 'drizzle-orm';
import { VehicleForms } from '@/components/driver/duty-forms';
import { requirePage } from '@/server/auth/guard';
import { getDb } from '@/server/db';
import { shifts, vehicles } from '@/server/db/schema';
import { driverForUser } from '@/server/rides/service';

export default async function Page({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const session = await requirePage(locale, 'driver.access');
  const driver = await driverForUser(session.user.id);
  const db = getDb();
  const now = new Date();
  const [list, [shift]] = await Promise.all([
    db.select().from(vehicles).where(ne(vehicles.status, 'inactive')).orderBy(asc(vehicles.plate)),
    db.select().from(shifts).where(and(eq(shifts.driverId, driver.id), lte(shifts.startsAt, new Date(now.getTime() + 3600_000)), gte(shifts.endsAt, new Date(now.getTime() - 3600_000)))).limit(1),
  ]);
  return <VehicleForms vehicles={list.map((v) => ({ id: v.id, label: `${v.plate} · ${v.manufacturer} ${v.model}`, odometerKm: v.odometerKm }))} defaultVehicleId={shift?.vehicleId ?? ''} />;
}

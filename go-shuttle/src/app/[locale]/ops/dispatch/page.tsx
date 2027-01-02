import { and, gte, lt } from 'drizzle-orm';
import { DispatchBoard, type BoardRide } from '@/components/ops/dispatch-board';
import { requirePage } from '@/server/auth/guard';
import { getDb } from '@/server/db';
import { shifts } from '@/server/db/schema';
import { listResources, listRides, utilisation } from '@/server/dispatch/service';
import { addDays, berlinDayStart, berlinParts } from '@/shared/time';

const monday = (iso: string) => addDays(iso, -((new Date(`${iso}T12:00:00Z`).getUTCDay() + 6) % 7));
const range = (start: string, count: number) => Array.from({ length: count }, (_, i) => addDays(start, i));

export default async function Page({ params, searchParams }: { params: Promise<{ locale: 'de' | 'en' }>; searchParams: Promise<{ view?: string; date?: string }> }) {
  const { locale } = await params;
  await requirePage(locale, 'ops.dispatch');
  const q = await searchParams;
  const today = berlinParts(new Date()).isoDate;
  const date = /^\d{4}-\d{2}-\d{2}$/.test(q.date ?? '') ? q.date! : today;
  const view = q.view === 'week' || q.view === 'month' ? q.view : 'day';

  const monthStart = `${date.slice(0, 7)}-01`;
  const days = view === 'day' ? [date] : view === 'week' ? range(monday(date), 7) : range(monday(monthStart), 42);
  const shiftBy = (direction: 1 | -1) => (view === 'month' ? addDays(monthStart, direction * (direction > 0 ? 32 : 1)).slice(0, 7) + '-01' : addDays(date, direction * (view === 'week' ? 7 : 1)));

  const from = berlinDayStart(days[0]!);
  const to = berlinDayStart(addDays(days[days.length - 1]!, 1));
  const [rows, resources, shiftRows] = await Promise.all([
    listRides(from, to),
    listResources(),
    getDb().select().from(shifts).where(and(gte(shifts.endsAt, from), lt(shifts.startsAt, to))),
  ]);
  const usage = utilisation(rows.map((r) => r.ride), shiftRows);
  const minuteOf = (d: Date) => {
    const p = berlinParts(d);
    return p.hour * 60 + p.minute;
  };

  const rides: BoardRide[] = rows.map(({ ride, booking, vehicleClass }) => ({
    id: ride.id,
    bookingId: booking.id,
    reference: booking.reference + (ride.leg === 2 ? '/2' : '') + (ride.unit > 1 ? ` · V${ride.unit}` : ''),
    unit: ride.unit,
    day: berlinParts(ride.pickupAt).isoDate,
    startMinute: minuteOf(ride.pickupAt),
    durationMinutes: Math.max(15, Math.round((ride.expectedEndAt.getTime() - ride.pickupAt.getTime()) / 60_000)),
    pickupAt: ride.pickupAt.toISOString(),
    status: ride.status,
    driverId: ride.driverId,
    vehicleId: ride.vehicleId,
    from: ride.pickup.address,
    to: ride.dropoff?.address ?? `${booking.durationHours} h`,
    passengers: booking.passengerCount,
    classCode: vehicleClass.name.de,
    delayMinutes: ride.delayMinutes,
  }));

  // A shift that crosses midnight is drawn on each day it touches.
  const driverShifts = (driverId: string) =>
    shiftRows
      .filter((s) => s.driverId === driverId)
      .flatMap((s) => {
        const first = berlinParts(s.startsAt).isoDate;
        const last = berlinParts(s.endsAt).isoDate;
        const list = [];
        for (let day = first; day <= last; day = addDays(day, 1)) {
          list.push({ day, startMinute: day === first ? minuteOf(s.startsAt) : 0, endMinute: day === last ? minuteOf(s.endsAt) : 1440, vehicleId: s.vehicleId });
        }
        return list;
      });

  return (
    <DispatchBoard
      view={view}
      date={date}
      days={days}
      today={today}
      previous={shiftBy(-1)}
      next={shiftBy(1)}
      rides={rides}
      drivers={resources.drivers.map((d) => ({ id: d.driver.id, name: `${d.firstName} ${d.lastName}`, shifts: driverShifts(d.driver.id), bookedMinutes: usage[d.driver.id]?.bookedMinutes ?? 0, shiftMinutes: usage[d.driver.id]?.shiftMinutes ?? 0 }))}
      vehicles={resources.vehicles.map((v) => ({ id: v.vehicle.id, label: `${v.vehicle.plate} · ${v.vehicle.model}` }))}
    />
  );
}

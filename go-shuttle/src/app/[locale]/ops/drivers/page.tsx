import { and, eq, gte, sql } from 'drizzle-orm';
import { getTranslations } from 'next-intl/server';
import { PageTitle, Panel, TableWrap } from '@/components/app/ui';
import { requirePage } from '@/server/auth/guard';
import { getDb } from '@/server/db';
import { drivers, rides, timeEntries, users } from '@/server/db/schema';
import { ResourceSection } from '@/server/resources/page';

export default async function Page({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const session = await requirePage(locale, 'ops.drivers');
  const t = await getTranslations('ops');
  const db = getDb();
  const since = new Date(new Date().getTime() - 30 * 86_400_000);
  const [names, rideStats, hours] = await Promise.all([
    db.select({ id: drivers.id, first: users.firstName, last: users.lastName }).from(drivers).innerJoin(users, eq(users.id, drivers.userId)).orderBy(users.lastName),
    db.select({ driverId: rides.driverId, rides: sql<number>`count(*)::int` }).from(rides).where(and(eq(rides.status, 'completed'), gte(rides.pickupAt, since))).groupBy(rides.driverId),
    db.select({ driverId: timeEntries.driverId, minutes: sql<number>`coalesce(sum(extract(epoch from (${timeEntries.clockOutAt} - ${timeEntries.clockInAt})) / 60 - ${timeEntries.breakMinutes}), 0)::int` }).from(timeEntries).where(and(gte(timeEntries.clockInAt, since), sql`${timeEntries.clockOutAt} is not null`)).groupBy(timeEntries.driverId),
  ]);
  return (
    <>
      <PageTitle title={t('nav.drivers')} />
      <div className="space-y-6">
        <ResourceSection name="drivers" role={session.user.role} />
        <Panel title={t('statistics.driver')}>
          <TableWrap>
            <table className="table">
              <thead>
                <tr>
                  <th>{t('dispatch.driver')}</th>
                  <th className="text-right">{t('statistics.rides')}</th>
                  <th className="text-right">{t('statistics.hours')}</th>
                </tr>
              </thead>
              <tbody>
                {names.map((d) => (
                  <tr key={d.id}>
                    <td>
                      {d.first} {d.last}
                    </td>
                    <td className="text-right">{rideStats.find((r) => r.driverId === d.id)?.rides ?? 0}</td>
                    <td className="text-right">{((hours.find((h) => h.driverId === d.id)?.minutes ?? 0) / 60).toLocaleString(locale, { maximumFractionDigits: 1 })}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </TableWrap>
        </Panel>
      </div>
    </>
  );
}

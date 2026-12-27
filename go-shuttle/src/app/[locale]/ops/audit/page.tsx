import { desc, eq } from 'drizzle-orm';
import { getTranslations } from 'next-intl/server';
import { PageTitle, Panel, TableWrap } from '@/components/app/ui';
import { requirePage } from '@/server/auth/guard';
import { getDb } from '@/server/db';
import { auditLogs, users } from '@/server/db/schema';
import { formatDateTime } from '@/shared/time';

export default async function Page({ params }: { params: Promise<{ locale: 'de' | 'en' }> }) {
  const { locale } = await params;
  await requirePage(locale, 'ops.audit');
  const t = await getTranslations('ops.audit');
  const rows = await getDb().select({ a: auditLogs, email: users.email }).from(auditLogs).leftJoin(users, eq(users.id, auditLogs.actorUserId)).orderBy(desc(auditLogs.id)).limit(300);
  return (
    <>
      <PageTitle title={(await getTranslations('ops.nav'))('audit')} />
      <Panel>
        <TableWrap>
          <table className="table">
            <thead>
              <tr>
                <th>{t('time')}</th>
                <th>{t('actor')}</th>
                <th>{t('action')}</th>
                <th>{t('entity')}</th>
                <th>{t('ip')}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map(({ a, email }) => (
                <tr key={a.id}>
                  <td className="whitespace-nowrap">{formatDateTime(a.createdAt, locale)}</td>
                  <td>{email ?? t('system')}</td>
                  <td className="font-mono text-xs">{a.action}</td>
                  <td className="text-xs">
                    {a.entity} {a.entityId?.slice(0, 8)}
                    {a.data && <span className="block max-w-md truncate text-muted">{JSON.stringify(a.data)}</span>}
                  </td>
                  <td className="text-xs">{a.ip ?? '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </TableWrap>
      </Panel>
    </>
  );
}

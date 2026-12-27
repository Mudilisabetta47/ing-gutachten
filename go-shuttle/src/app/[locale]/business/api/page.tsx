import { getTranslations } from 'next-intl/server';
import { PageTitle, Panel } from '@/components/app/ui';
import { ApiKeys } from '@/components/portal/business-forms';
import { listApiKeys } from '@/server/business/service';
import { requireCompanyPage } from '@/server/business/page';
import { env } from '@/server/env';
import { formatDateTime } from '@/shared/time';

const ENDPOINTS = [
  ['POST', '/api/v1/quotes'],
  ['POST', '/api/v1/bookings'],
  ['GET', '/api/v1/bookings'],
  ['GET', '/api/v1/bookings/{reference}'],
  ['POST', '/api/v1/bookings/{reference}/cancel'],
  ['GET', '/api/v1/invoices'],
];

export default async function Page({ params }: { params: Promise<{ locale: 'de' | 'en' }> }) {
  const { locale } = await params;
  const { company } = await requireCompanyPage(locale, 'apikeys.manage');
  const t = await getTranslations('business');
  const keys = await listApiKeys(company.id);
  return (
    <>
      <PageTitle title={t('nav.api')} />
      <ApiKeys keys={keys.map((k) => ({ id: k.id, name: k.name, prefix: k.prefix, created: formatDateTime(k.createdAt, locale), lastUsed: k.lastUsedAt ? formatDateTime(k.lastUsedAt, locale) : null, revoked: Boolean(k.revokedAt) }))} />
      <Panel title={t('endpoints')} className="mt-6">
        <ul className="space-y-1 font-mono text-sm">
          {ENDPOINTS.map(([method, path]) => (
            <li key={method! + path}>
              <span className="inline-block w-14 text-royal-500">{method}</span>
              {env().APP_URL}
              {path}
            </li>
          ))}
        </ul>
        <pre className="mt-4 overflow-x-auto bg-mist p-3 text-xs">{`curl -H "Authorization: Bearer gs_live_…" ${env().APP_URL}/api/v1/bookings`}</pre>
      </Panel>
    </>
  );
}

import { getTranslations } from 'next-intl/server';
import { PageTitle, Panel } from '@/components/app/ui';
import { BillingPortalButton } from '@/components/portal/account-forms';
import { requirePage } from '@/server/auth/guard';
import { reportError } from '@/server/monitoring';
import { paymentMethodsForUser } from '@/server/payments/stripe';

export default async function Page({ params }: { params: Promise<{ locale: 'de' | 'en' }> }) {
  const { locale } = await params;
  const session = await requirePage(locale, 'account.access');
  const t = await getTranslations('account');
  const data = await paymentMethodsForUser(session.user.id).catch((error) => {
    reportError(error, { where: 'paymentMethods' });
    return { configured: false as const, methods: [] };
  });
  return (
    <>
      <PageTitle title={t('paymentTitle')} />
      <Panel className="max-w-2xl">
        {!data.configured ? (
          <p className="text-muted">{t('paymentUnavailable')}</p>
        ) : (
          <>
            {data.methods.length === 0 && <p className="mb-4 text-muted">{t('paymentNone')}</p>}
            <ul className="mb-4 divide-y divide-line">
              {data.methods.map((m) => (
                <li key={m.id} className="flex justify-between gap-4 py-3">
                  <span className="font-medium uppercase">
                    {m.brand} •••• {m.last4}
                  </span>
                  <span className="text-muted">{t('cardExpires', { date: `${m.expMonth}/${m.expYear}` })}</span>
                </li>
              ))}
            </ul>
            <BillingPortalButton />
          </>
        )}
        <p className="mt-4 text-sm text-muted">{t('paymentNote')}</p>
      </Panel>
    </>
  );
}

import { getTranslations } from 'next-intl/server';
import { PageTitle } from '@/components/app/ui';
import { AddressBook } from '@/components/portal/account-forms';
import { myAddresses } from '@/server/account/queries';
import { requirePage } from '@/server/auth/guard';

export default async function Page({ params }: { params: Promise<{ locale: 'de' | 'en' }> }) {
  const { locale } = await params;
  const session = await requirePage(locale, 'account.access');
  const t = await getTranslations('account');
  return (
    <>
      <PageTitle title={t('nav.addresses')} />
      <AddressBook items={(await myAddresses(session.user.id)).map(({ id, label, address, lat, lng }) => ({ id, label, address, lat, lng }))} />
    </>
  );
}

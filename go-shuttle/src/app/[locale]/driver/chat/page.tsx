import { getTranslations } from 'next-intl/server';
import { Chat } from '@/components/ops/chat';
import { requirePage } from '@/server/auth/guard';

export default async function Page({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  await requirePage(locale, 'driver.access');
  const t = await getTranslations('driver.chat');
  return (
    <div className="flex h-[calc(100dvh-13rem)] flex-col">
      <h1 className="mb-3 text-2xl font-medium">{t('dispatch')}</h1>
      <div className="min-h-0 flex-1 border border-line bg-white p-3">
        <Chat url="/api/driver/chat" mine="driver" />
      </div>
    </div>
  );
}

import { Console } from '@/components/ops/console';
import { requirePage } from '@/server/auth/guard';
import { consoleData } from '@/server/dispatch/console';

export default async function Page({ params }: { params: Promise<{ locale: 'de' | 'en' }> }) {
  const { locale } = await params;
  await requirePage(locale, 'ops.dispatch');
  return <Console initial={await consoleData()} mapStyleUrl={process.env.MAP_STYLE_URL || null} />;
}

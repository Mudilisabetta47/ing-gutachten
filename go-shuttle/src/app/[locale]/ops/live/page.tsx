import { LiveView } from '@/components/ops/live-view';
import { requirePage } from '@/server/auth/guard';
import { liveOverview } from '@/server/dispatch/live';

export default async function Page({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  await requirePage(locale, 'ops.dispatch');
  return <LiveView initial={await liveOverview()} mapStyleUrl={process.env.MAP_STYLE_URL || null} />;
}

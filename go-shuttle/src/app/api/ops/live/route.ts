import { route } from '@/server/http/route';
import { liveOverview } from '@/server/dispatch/live';

export const GET = route({ auth: 'ops.dispatch' }, async () => liveOverview());

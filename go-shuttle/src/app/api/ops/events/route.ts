import { route } from '@/server/http/route';
import { eventStream } from '@/server/realtime';

export const dynamic = 'force-dynamic';
export const GET = route({ auth: 'ops.access' }, async ({ req }) => eventStream(['ops'], req.signal));

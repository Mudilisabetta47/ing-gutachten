import { consoleData } from '@/server/dispatch/console';
import { route } from '@/server/http/route';

export const GET = route({ auth: 'ops.dispatch' }, async () => consoleData());

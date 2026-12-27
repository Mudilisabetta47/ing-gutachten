import { route } from '@/server/http/route';
import { notFound } from '@/server/http/errors';
import { eventStream } from '@/server/realtime';
import { trackRide } from '@/server/tracking';

export const dynamic = 'force-dynamic';
export const GET = route<undefined, { token: string }>({ limit: { name: 'track-events', max: 30, windowSeconds: 60 } }, async ({ req, params }) => {
  const token = params.token.slice(0, 200);
  if ((await trackRide(token)).state !== 'ok') throw notFound();
  return eventStream([`ride:${token.split('~')[0]}`], req.signal);
});

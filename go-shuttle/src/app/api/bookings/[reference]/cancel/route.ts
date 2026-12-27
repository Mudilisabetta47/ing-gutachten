import { z } from 'zod';
import { actorFromSession } from '@/server/booking/context';
import { getBookingByReference, requestCancellation } from '@/server/booking/service';
import { route } from '@/server/http/route';
import { flushNotificationsSoon } from '@/server/notifications/dispatch';

const body = z.object({ token: z.string().max(100).nullable().default(null), reason: z.string().trim().max(500).default('') });

export const POST = route<z.output<typeof body>, { reference: string }>(
  { auth: 'optional', body, limit: { name: 'cancel', max: 10, windowSeconds: 600 } },
  async ({ body, params, session, ip }) => {
    const actor = actorFromSession(session, ip);
    const booking = await getBookingByReference(params.reference, actor, body.token);
    const result = await requestCancellation(booking, body.reason, actor);
    flushNotificationsSoon();
    return result;
  },
);

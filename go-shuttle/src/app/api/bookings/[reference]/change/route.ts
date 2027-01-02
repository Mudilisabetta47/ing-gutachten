import { z } from 'zod';
import { canChange, openChangeRequest, priceChange, requestChange } from '@/server/booking/changes';
import { actorFromSession } from '@/server/booking/context';
import { getBookingByReference } from '@/server/booking/service';
import { conflict } from '@/server/http/errors';
import { route } from '@/server/http/route';
import { flushNotificationsSoon } from '@/server/notifications/dispatch';
import { changeSchema } from '@/shared/booking-schema';

const body = changeSchema.extend({ token: z.string().max(100).nullable().default(null), confirm: z.boolean().default(false) });

export const POST = route<z.output<typeof body>, { reference: string }>(
  { auth: 'optional', body, limit: { name: 'change', max: 20, windowSeconds: 600 } },
  async ({ body, params, session, ip }) => {
    const { token, confirm, ...input } = body;
    const actor = actorFromSession(session, ip);
    const booking = await getBookingByReference(params.reference, actor, token);
    if (!confirm) {
      if (!(await canChange(booking))) throw conflict('not_changeable');
      if (await openChangeRequest(booking.id)) throw conflict('change_open');
      const priced = await priceChange(booking, input);
      return { preview: true, grossCents: priced.grossCents, deltaCents: priced.deltaCents, direct: priced.direct };
    }
    const result = await requestChange(booking, input, actor);
    flushNotificationsSoon();
    return result;
  },
);

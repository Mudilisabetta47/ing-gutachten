import { z } from 'zod';
import { actorFromSession } from '@/server/booking/context';
import { getBookingByReference } from '@/server/booking/service';
import { route } from '@/server/http/route';
import { createCheckout } from '@/server/payments/stripe';

const body = z.object({ token: z.string().max(100).nullable().default(null) });

export const POST = route<z.output<typeof body>, { reference: string }>(
  { auth: 'optional', body, limit: { name: 'pay', max: 15, windowSeconds: 600 } },
  async ({ body, params, session, ip }) => {
    const booking = await getBookingByReference(params.reference, actorFromSession(session, ip), body.token);
    return { checkoutUrl: await createCheckout(booking, body.token) };
  },
);

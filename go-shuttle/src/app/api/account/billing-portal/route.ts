import { z } from 'zod';
import { env } from '@/server/env';
import { route } from '@/server/http/route';
import { billingPortalUrl } from '@/server/payments/stripe';

export const POST = route({ auth: 'account.access', body: z.object({ locale: z.enum(['de', 'en']) }), limit: { name: 'portal', max: 10, windowSeconds: 600 } }, async ({ body, session }) => {
  return { url: await billingPortalUrl(session!.user.id, `${env().APP_URL}${body.locale === 'de' ? '' : '/en'}/account/payment`) };
});

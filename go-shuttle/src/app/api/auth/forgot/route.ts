import { z } from 'zod';
import { requestPasswordReset } from '@/server/auth/service';
import { route } from '@/server/http/route';
import { flushNotificationsSoon } from '@/server/notifications/dispatch';

export const POST = route({ body: z.object({ email: z.email().max(200) }), limit: { name: 'forgot', max: 5, windowSeconds: 3600 } }, async ({ body }) => {
  await requestPasswordReset(body.email);
  flushNotificationsSoon();
  return { ok: true };
});

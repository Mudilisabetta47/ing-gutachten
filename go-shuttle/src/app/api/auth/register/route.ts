import { z } from 'zod';
import { register } from '@/server/auth/service';
import { route } from '@/server/http/route';
import { flushNotificationsSoon } from '@/server/notifications/dispatch';

const body = z.object({
  email: z.email().max(200),
  password: z.string().max(200),
  firstName: z.string().trim().min(1).max(80),
  lastName: z.string().trim().min(1).max(80),
  phone: z.string().trim().max(40).optional(),
  locale: z.enum(['de', 'en']).default('de'),
});

export const POST = route({ body, limit: { name: 'register', max: 5, windowSeconds: 3600 } }, async ({ body }) => {
  await register(body);
  flushNotificationsSoon();
  return { ok: true };
});

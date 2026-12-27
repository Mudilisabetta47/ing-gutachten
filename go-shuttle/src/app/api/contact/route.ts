import { z } from 'zod';
import { createContactRequest } from '@/server/content/contact';
import { route } from '@/server/http/route';
import { flushNotificationsSoon } from '@/server/notifications/dispatch';

const body = z.object({
  name: z.string().trim().min(2).max(120),
  email: z.email().max(200),
  subject: z.string().trim().min(2).max(160),
  message: z.string().trim().min(5).max(4000),
  locale: z.enum(['de', 'en']).default('de'),
  website: z.string().max(200).optional(),
});

export const POST = route({ body, auth: 'optional', limit: { name: 'contact', max: 5, windowSeconds: 600 } }, async ({ body, session }) => {
  if (body.website) return { ok: true }; // honeypot: pretend success, store nothing
  await createContactRequest({ ...body, userId: session?.user.id });
  flushNotificationsSoon();
  return { ok: true };
});

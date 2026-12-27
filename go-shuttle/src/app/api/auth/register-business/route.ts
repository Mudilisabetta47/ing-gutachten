import { z } from 'zod';
import { registerCompany } from '@/server/business/service';
import { route } from '@/server/http/route';
import { flushNotificationsSoon } from '@/server/notifications/dispatch';

const s = (min: number, max: number) => z.string().trim().min(min).max(max);
const body = z.object({
  companyName: s(2, 160),
  type: z.enum(['company', 'hotel', 'organizer', 'agency']),
  vatId: s(0, 30).optional(),
  street: s(2, 160),
  zip: s(3, 12),
  city: s(2, 100),
  firstName: s(1, 80),
  lastName: s(1, 80),
  email: z.email().max(200),
  phone: s(6, 40),
  password: z.string().max(200),
  locale: z.enum(['de', 'en']).default('de'),
});

export const POST = route({ body, limit: { name: 'register-business', max: 4, windowSeconds: 3600 } }, async ({ body }) => {
  await registerCompany(body);
  flushNotificationsSoon();
  return { ok: true };
});

import { eq } from 'drizzle-orm';
import { z } from 'zod';
import { changePassword } from '@/server/auth/service';
import { getDb } from '@/server/db';
import { users } from '@/server/db/schema';
import { route } from '@/server/http/route';

const profile = z.object({ firstName: z.string().trim().min(1).max(80), lastName: z.string().trim().min(1).max(80), phone: z.string().trim().max(40), locale: z.enum(['de', 'en']) });
export const PATCH = route({ auth: 'user', body: profile }, async ({ body, session }) => {
  await getDb().update(users).set(body).where(eq(users.id, session!.user.id));
});

const password = z.object({ current: z.string().max(200), next: z.string().max(200) });
export const POST = route({ auth: 'user', body: password, limit: { name: 'password', max: 6, windowSeconds: 900 } }, async ({ body, session }) => {
  await changePassword(session!.user.id, body.current, body.next, session!.tokenHash);
});

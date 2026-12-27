import { z } from 'zod';
import { resetPassword } from '@/server/auth/service';
import { route } from '@/server/http/route';

export const POST = route({ body: z.object({ token: z.string().max(100), password: z.string().max(200) }), limit: { name: 'reset', max: 10, windowSeconds: 3600 } }, async ({ body }) => {
  await resetPassword(body.token, body.password);
  return { ok: true };
});

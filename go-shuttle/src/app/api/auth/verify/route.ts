import { z } from 'zod';
import { verifyEmail } from '@/server/auth/service';
import { route } from '@/server/http/route';

export const POST = route({ body: z.object({ token: z.string().max(100) }), limit: { name: 'verify', max: 20, windowSeconds: 3600 } }, async ({ body }) => {
  await verifyEmail(body.token);
  return { ok: true };
});

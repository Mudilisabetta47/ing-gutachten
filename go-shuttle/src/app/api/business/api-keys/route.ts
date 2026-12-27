import { z } from 'zod';
import { actorFromSession } from '@/server/booking/context';
import { createApiKey, requireCompany, revokeApiKey } from '@/server/business/service';
import { route } from '@/server/http/route';

export const POST = route({ auth: 'business.access', body: z.object({ name: z.string().trim().min(2).max(60) }), limit: { name: 'apikey', max: 10, windowSeconds: 3600 } }, async ({ body, session, ip }) => {
  const company = requireCompany(session!, 'apikeys.manage');
  return createApiKey(company.id, body.name, actorFromSession(session, ip));
});

export const DELETE = route({ auth: 'business.access', body: z.object({ id: z.uuid() }) }, async ({ body, session, ip }) => {
  const company = requireCompany(session!, 'apikeys.manage');
  await revokeApiKey(company.id, body.id, actorFromSession(session, ip));
});

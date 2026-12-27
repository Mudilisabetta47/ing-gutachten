import { z } from 'zod';
import { badRequest } from '@/server/http/errors';
import { route } from '@/server/http/route';
import { mapsProvider } from '@/server/maps';

const query = z.object({ id: z.string().min(1).max(300), locale: z.string().max(5).default('de'), session: z.string().max(64).default('') });

export const GET = route({ limit: { name: 'place', max: 60, windowSeconds: 60 } }, async ({ req }) => {
  const input = query.parse(Object.fromEntries(req.nextUrl.searchParams));
  const point = await mapsProvider()?.retrieve(input.id, input.locale, input.session);
  if (!point) throw badRequest('invalid_address');
  return { point };
});

import { z } from 'zod';
import { route } from '@/server/http/route';
import { mapsProvider } from '@/server/maps';
import { reportError } from '@/server/monitoring';

const query = z.object({ q: z.string().trim().min(2).max(120), locale: z.string().max(5).default('de'), session: z.string().max(64).default('') });

export const GET = route({ limit: { name: 'autocomplete', max: 120, windowSeconds: 60 } }, async ({ req }) => {
  const input = query.parse(Object.fromEntries(req.nextUrl.searchParams));
  const provider = mapsProvider();
  if (!provider) return { suggestions: [], provider: null };
  try {
    return { suggestions: await provider.suggest(input.q, input.locale, input.session), provider: provider.name };
  } catch (error) {
    reportError(error, { where: 'maps.suggest' });
    return { suggestions: [], provider: null };
  }
});

import { z } from 'zod';
import { actorFromSession } from '@/server/booking/context';
import { route } from '@/server/http/route';
import { can } from '@/server/auth/permissions';
import { forbidden } from '@/server/http/errors';
import { saveContentPage, savePricingSettings, saveProviderSettings } from '@/server/content/admin';
import { contentSchema, pricingSettingsSchema, providerSchema } from '@/shared/settings-schema';

const body = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('pricing'), data: pricingSettingsSchema }),
  z.object({ kind: z.literal('provider'), data: providerSchema }),
  z.object({ kind: z.literal('content'), data: contentSchema }),
]);

export const PUT = route<z.output<typeof body>>({ auth: 'ops.access', body }, async ({ body, session, ip }) => {
  if (!can(session!.user.role, body.kind === 'pricing' ? 'ops.pricing' : 'ops.content')) throw forbidden();
  const actor = actorFromSession(session, ip);
  if (body.kind === 'pricing') await savePricingSettings(body.data, actor);
  else if (body.kind === 'provider') await saveProviderSettings(body.data, actor);
  else await saveContentPage(body.data, actor);
});

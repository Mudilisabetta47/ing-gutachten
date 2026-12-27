import { z } from 'zod';
import { audit } from '@/server/audit';
import { route } from '@/server/http/route';
import { markInvoicePaid, runMonthlyStatements } from '@/server/invoicing/service';
import { flushNotificationsSoon } from '@/server/notifications/dispatch';

const body = z.discriminatedUnion('action', [
  z.object({ action: z.literal('paid'), id: z.uuid() }),
  z.object({ action: z.literal('statements'), month: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/) }),
]);

export const POST = route<z.output<typeof body>>({ auth: 'ops.finance', body }, async ({ body, session, ip }) => {
  if (body.action === 'paid') {
    await markInvoicePaid(body.id);
    await audit({ actorUserId: session!.user.id, action: 'invoice.paid', entity: 'invoice', entityId: body.id, ip });
    return { ok: true };
  }
  const created = await runMonthlyStatements(body.month);
  flushNotificationsSoon();
  return { created: created.length };
});

import { z } from 'zod';
import { adjustPrice, decideAdjustment } from '@/server/booking/adjustments';
import { decideChange } from '@/server/booking/changes';
import { actorFromSession } from '@/server/booking/context';
import { addBookingNote } from '@/server/booking/notes';
import { cancelByStaff, getBookingById, recordManualPayment, sendOffer } from '@/server/booking/service';
import { route } from '@/server/http/route';
import { flushNotificationsSoon } from '@/server/notifications/dispatch';
import { createCheckout } from '@/server/payments/stripe';
import { can } from '@/server/auth/permissions';
import { forbidden } from '@/server/http/errors';

const body = z.discriminatedUnion('action', [
  z.object({ action: z.literal('offer'), grossCents: z.number().int().positive().max(100_000_000) }),
  z.object({ action: z.literal('cancel'), feeCents: z.number().int().min(0) }),
  z.object({ action: z.literal('manualPayment'), note: z.string().trim().min(3).max(300) }),
  z.object({ action: z.literal('paymentLink') }),
  z.object({ action: z.literal('adjustPrice'), grossCents: z.number().int().min(0).max(100_000_000), reason: z.string().trim().min(3).max(300) }),
  z.object({ action: z.literal('adjustment'), adjustmentId: z.uuid(), apply: z.boolean() }),
  z.object({ action: z.literal('change'), requestId: z.uuid(), approve: z.boolean(), response: z.string().trim().max(500).default(''), grossCents: z.number().int().min(0).max(100_000_000).nullable().default(null) }),
  z.object({ action: z.literal('note'), body: z.string().trim().min(1).max(2000) }),
]);

export const POST = route<z.output<typeof body>, { id: string }>({ auth: 'ops.bookings', body }, async ({ body, params, session, ip }) => {
  const id = z.uuid().parse(params.id);
  const actor = actorFromSession(session, ip);
  let result: object = { ok: true };
  if (body.action === 'offer') await sendOffer(id, body.grossCents, actor);
  if (body.action === 'cancel') await cancelByStaff(id, body.feeCents, actor);
  if (body.action === 'manualPayment') {
    // Booking a payment is a finance action.
    if (!can(session!.user.role, 'ops.finance')) throw forbidden();
    await recordManualPayment(id, body.note, actor);
  }
  if (body.action === 'paymentLink') result = { url: await createCheckout(await getBookingById(id), null) };
  const permissions = { finance: can(session!.user.role, 'ops.finance') };
  if (body.action === 'adjustPrice') await adjustPrice(id, body.grossCents, body.reason, actor, permissions);
  if (body.action === 'adjustment') await decideAdjustment(body.adjustmentId, body.apply, actor, permissions);
  if (body.action === 'change') await decideChange(body.requestId, { approve: body.approve, response: body.response, grossCents: body.grossCents }, actor, permissions);
  if (body.action === 'note') await addBookingNote(id, body.body, actor);
  flushNotificationsSoon();
  return result;
});

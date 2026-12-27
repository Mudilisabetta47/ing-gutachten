import { z } from 'zod';
import { actorFromSession } from '@/server/booking/context';
import { inviteMember, requireCompany, updateMember } from '@/server/business/service';
import { route } from '@/server/http/route';
import { flushNotificationsSoon } from '@/server/notifications/dispatch';

const role = z.enum(['owner', 'approver', 'booker', 'traveller']);
const invite = z.object({ email: z.email().max(200), firstName: z.string().trim().min(1).max(80), lastName: z.string().trim().min(1).max(80), role, costCenterId: z.uuid().nullable().default(null), requiresApproval: z.boolean().default(false), locale: z.enum(['de', 'en']).default('de') });

export const POST = route({ auth: 'business.access', body: invite }, async ({ body, session, ip }) => {
  const company = requireCompany(session!, 'members.manage');
  await inviteMember(company.id, body, actorFromSession(session, ip));
  flushNotificationsSoon();
});

const patch = z.object({ userId: z.uuid(), role: role.optional(), active: z.boolean().optional(), requiresApproval: z.boolean().optional(), costCenterId: z.uuid().nullable().optional() });

export const PATCH = route({ auth: 'business.access', body: patch }, async ({ body, session, ip }) => {
  const company = requireCompany(session!, 'members.manage');
  const { userId, ...changes } = body;
  await updateMember(company.id, userId, changes, actorFromSession(session, ip));
});

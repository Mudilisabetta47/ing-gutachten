import { z } from 'zod';
import { actorFromSession } from '@/server/booking/context';
import { listDocuments, uploadDocument } from '@/server/documents/service';
import { badRequest, forbidden } from '@/server/http/errors';
import { route } from '@/server/http/route';
import { can } from '@/server/auth/permissions';

const owner = z.object({ ownerType: z.enum(['vehicle', 'driver']), ownerId: z.uuid() });
const assertAccess = (role: Parameters<typeof can>[0], type: 'vehicle' | 'driver') => {
  if (!can(role, type === 'vehicle' ? 'ops.fleet' : 'ops.drivers')) throw forbidden();
};

export const GET = route({ auth: 'ops.access' }, async ({ req, session }) => {
  const q = owner.parse(Object.fromEntries(req.nextUrl.searchParams));
  assertAccess(session!.user.role, q.ownerType);
  return { documents: (await listDocuments(q.ownerType, q.ownerId)).map(({ storageKey: _storageKey, ...d }) => d) };
});

export const POST = route({ auth: 'ops.access', limit: { name: 'upload', max: 60, windowSeconds: 600 } }, async ({ req, session, ip }) => {
  if (Number(req.headers.get('content-length') ?? 0) > 11 * 1024 * 1024) throw badRequest('file_too_large');
  const form = await req.formData();
  const meta = owner.extend({ kind: z.string().trim().min(2).max(40).regex(/^[a-z_]+$/), validUntil: z.union([z.literal(''), z.string().regex(/^\d{4}-\d{2}-\d{2}$/)]).default('') }).parse(Object.fromEntries(form));
  assertAccess(session!.user.role, meta.ownerType);
  const file = form.get('file');
  if (!(file instanceof File)) throw badRequest('invalid_request');
  await uploadDocument({ ...meta, validUntil: meta.validUntil || null, file }, actorFromSession(session, ip));
});

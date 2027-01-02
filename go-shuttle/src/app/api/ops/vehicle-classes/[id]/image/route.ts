import { z } from 'zod';
import { actorFromSession } from '@/server/booking/context';
import { MAX_PHOTO_BYTES, removeClassPhoto, uploadClassPhoto } from '@/server/content/fleet-images';
import { badRequest } from '@/server/http/errors';
import { route } from '@/server/http/route';

export const POST = route<undefined, { id: string }>({ auth: 'ops.pricing', limit: { name: 'class-photo', max: 40, windowSeconds: 600 } }, async ({ req, params, session, ip }) => {
  if (Number(req.headers.get('content-length') ?? 0) > MAX_PHOTO_BYTES + 100_000) throw badRequest('file_too_large');
  const file = (await req.formData()).get('file');
  if (!(file instanceof File)) throw badRequest('invalid_request');
  await uploadClassPhoto(z.uuid().parse(params.id), file, actorFromSession(session, ip));
});

export const DELETE = route<undefined, { id: string }>({ auth: 'ops.pricing' }, async ({ params, session, ip }) => {
  await removeClassPhoto(z.uuid().parse(params.id), actorFromSession(session, ip));
});

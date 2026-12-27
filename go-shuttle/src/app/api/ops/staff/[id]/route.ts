import { z } from 'zod';
import { actorFromSession } from '@/server/booking/context';
import { route } from '@/server/http/route';
import { resetTwoFactor } from '@/server/resources/service';

export const DELETE = route<undefined, { id: string }>({ auth: 'ops.users' }, async ({ params, session, ip }) => {
  await resetTwoFactor(z.uuid().parse(params.id), actorFromSession(session, ip));
});

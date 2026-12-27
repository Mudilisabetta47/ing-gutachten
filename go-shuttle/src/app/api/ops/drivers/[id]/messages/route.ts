import { z } from 'zod';
import { route } from '@/server/http/route';
import { driverThread, sendDriverMessage } from '@/server/support/service';

type P = { id: string };

export const GET = route<undefined, P>({ auth: 'ops.dispatch' }, async ({ params }) => ({ messages: await driverThread(z.uuid().parse(params.id), 'staff') }));

export const POST = route<{ body: string }, P>({ auth: 'ops.dispatch', body: z.object({ body: z.string().trim().min(1).max(1000) }) }, async ({ body, params, session }) => {
  await sendDriverMessage(z.uuid().parse(params.id), body.body, session!.user.id, true);
});

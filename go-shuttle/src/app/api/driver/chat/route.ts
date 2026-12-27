import { z } from 'zod';
import { route } from '@/server/http/route';
import { driverForUser } from '@/server/rides/service';
import { driverThread, sendDriverMessage } from '@/server/support/service';

export const GET = route({ auth: 'driver.access' }, async ({ session }) => {
  const driver = await driverForUser(session!.user.id);
  return { messages: await driverThread(driver.id, 'driver') };
});

export const POST = route({ auth: 'driver.access', body: z.object({ body: z.string().trim().min(1).max(1000) }), limit: { name: 'chat', max: 60, windowSeconds: 60 } }, async ({ body, session }) => {
  const driver = await driverForUser(session!.user.id);
  await sendDriverMessage(driver.id, body.body, session!.user.id, false);
});

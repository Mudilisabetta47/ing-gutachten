import { and, eq } from 'drizzle-orm';
import { z } from 'zod';
import { getDb } from '@/server/db';
import { addresses } from '@/server/db/schema';
import { route } from '@/server/http/route';
import { geoPointSchema } from '@/shared/booking-schema';

export const POST = route({ auth: 'account.access', body: z.object({ label: z.string().trim().min(1).max(60), point: geoPointSchema }) }, async ({ body, session }) => {
  await getDb().insert(addresses).values({ userId: session!.user.id, label: body.label, address: body.point.address, lat: body.point.lat, lng: body.point.lng });
});

export const DELETE = route({ auth: 'account.access', body: z.object({ id: z.uuid() }) }, async ({ body, session }) => {
  await getDb().delete(addresses).where(and(eq(addresses.id, body.id), eq(addresses.userId, session!.user.id)));
});

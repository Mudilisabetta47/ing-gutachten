import { sql } from 'drizzle-orm';
import { NextResponse } from 'next/server';
import { getDb } from '@/server/db';
import { env, mapsProviderName, stripeConfigured } from '@/server/env';
import { getRedis } from '@/server/redis';

export const dynamic = 'force-dynamic';

/** Liveness/readiness probe. Reports which integrations are configured, never any secret. */
export async function GET() {
  let database = false;
  let redis: boolean | null = null;
  try {
    await getDb().execute(sql`select 1`);
    database = true;
  } catch {
    database = false;
  }
  const client = getRedis();
  if (client) redis = (await client.ping().catch(() => '')) === 'PONG';
  const ok = database && redis !== false;
  return NextResponse.json(
    { ok, database, redis, integrations: { payments: stripeConfigured(), maps: mapsProviderName(), email: Boolean(env().SMTP_URL), objectStorage: Boolean(env().S3_BUCKET) } },
    { status: ok ? 200 : 503 },
  );
}

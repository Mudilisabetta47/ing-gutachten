import { NextResponse } from 'next/server';
import { route } from '@/server/http/route';
import { trackRide } from '@/server/tracking';

export const GET = route<undefined, { token: string }>({ limit: { name: 'track', max: 120, windowSeconds: 60 } }, async ({ params }) => {
  const result = await trackRide(params.token.slice(0, 200));
  return NextResponse.json(result, { status: result.state === 'invalid' ? 404 : 200, headers: { 'cache-control': 'no-store' } });
});

/** Wrapper for the partner API: bearer key instead of cookies, per-key rate limit. */
import { NextResponse, type NextRequest } from 'next/server';
import type { Actor } from '../booking/context';
import { authenticateApiKey } from '../business/service';
import { sha256 } from '../security/crypto';
import { rateLimit } from '../security/rate-limit';
import { unauthorized } from './errors';
import { clientIp, errorResponse } from './route';

export function partnerRoute<P = Record<string, string>>(handler: (ctx: { req: NextRequest; actor: Actor; params: P }) => Promise<object | Response>) {
  return async (req: NextRequest, segment: { params: Promise<P> }) => {
    try {
      const header = req.headers.get('authorization');
      const limited = await rateLimit(`api:${header ? sha256(header) : clientIp(req)}`, 120, 60);
      if (!limited.ok) return NextResponse.json({ error: 'rate_limited' }, { status: 429, headers: { 'retry-after': String(limited.retryAfter) } });
      const actor = await authenticateApiKey(header, clientIp(req));
      if (!actor) throw unauthorized();
      const result = await handler({ req, actor, params: await segment?.params });
      return result instanceof Response ? result : NextResponse.json(result);
    } catch (error) {
      return errorResponse(error, req);
    }
  };
}

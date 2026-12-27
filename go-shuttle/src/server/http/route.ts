/**
 * Wrapper for every JSON route handler: authentication, permission, CSRF,
 * rate limiting, input validation and uniform error responses.
 */
import { NextResponse, type NextRequest } from 'next/server';
import { z, ZodError } from 'zod';
import { can, type Permission } from '../auth/permissions';
import { findSession, needsSecondFactor, SESSION_COOKIE, type Session } from '../auth/session';
import { env } from '../env';
import { reportError } from '../monitoring';
import { rateLimit } from '../security/rate-limit';
import { ApiError, forbidden, unauthorized } from './errors';

type Options<B> = {
  auth?: Permission | 'user' | 'optional';
  /** Allow a staff session that has not passed 2FA yet (used by the 2FA endpoints). */
  allowPendingMfa?: boolean;
  body?: z.ZodType<B>;
  limit?: { name: string; max: number; windowSeconds: number };
};

export type RouteContext<B, P> = {
  req: NextRequest;
  body: B;
  params: P;
  session: Session | null;
  ip: string;
};

export function clientIp(req: Request): string {
  return req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || req.headers.get('x-real-ip') || '0.0.0.0';
}

/** Rejects cross-site state-changing requests (defence in depth besides SameSite=Lax). */
export function assertSameOrigin(req: Request) {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return;
  if (req.headers.get('sec-fetch-site') === 'cross-site') throw forbidden('csrf');
  const origin = req.headers.get('origin');
  if (!origin) return; // non-browser clients send no Origin and carry no ambient cookies
  const allowed = new Set([new URL(env().APP_URL).host, req.headers.get('x-forwarded-host'), req.headers.get('host')]);
  let host: string;
  try {
    host = new URL(origin).host;
  } catch {
    throw forbidden('csrf');
  }
  if (!allowed.has(host)) throw forbidden('csrf');
}

export function errorResponse(error: unknown, req?: Request) {
  if (error instanceof ApiError) {
    return NextResponse.json({ error: error.code, details: error.details }, { status: error.status });
  }
  if (error instanceof ZodError) {
    return NextResponse.json({ error: 'validation', details: z.flattenError(error).fieldErrors }, { status: 400 });
  }
  reportError(error, { path: req ? new URL(req.url).pathname : undefined });
  return NextResponse.json({ error: 'server_error' }, { status: 500 });
}

export function route<B = undefined, P = Record<string, string>>(
  options: Options<B>,
  handler: (ctx: RouteContext<B, P>) => Promise<Response | object | void>,
) {
  return async (req: NextRequest, segment: { params: Promise<P> }) => {
    try {
      assertSameOrigin(req);
      const ip = clientIp(req);
      if (options.limit) {
        const res = await rateLimit(`${options.limit.name}:${ip}`, options.limit.max, options.limit.windowSeconds);
        if (!res.ok) {
          return NextResponse.json({ error: 'rate_limited' }, { status: 429, headers: { 'retry-after': String(res.retryAfter) } });
        }
      }

      let session: Session | null = null;
      if (options.auth) {
        session = await findSession(req.cookies.get(SESSION_COOKIE)?.value);
        if (options.auth !== 'optional') {
          if (!session) throw unauthorized();
          if (!options.allowPendingMfa && needsSecondFactor(session)) throw forbidden('mfa_required');
          if (options.auth !== 'user' && !can(session.user.role, options.auth)) throw forbidden();
        } else if (session && needsSecondFactor(session)) {
          session = null;
        }
      }

      let body = undefined as B;
      if (options.body) {
        const raw = await req.json().catch(() => {
          throw new ApiError(400, 'invalid_json');
        });
        body = options.body.parse(raw);
      }

      const result = await handler({ req, body, params: await segment?.params, session, ip });
      if (result instanceof Response) return result;
      return NextResponse.json(result ?? { ok: true });
    } catch (error) {
      return errorResponse(error, req);
    }
  };
}

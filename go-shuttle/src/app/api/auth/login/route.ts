import { NextResponse } from 'next/server';
import { z } from 'zod';
import { login } from '@/server/auth/service';
import { findSession, needsSecondFactor, SESSION_COOKIE } from '@/server/auth/session';
import { sessionCookie } from '@/server/auth/cookie';
import { route } from '@/server/http/route';

const body = z.object({ email: z.email().max(200), password: z.string().min(1).max(200) });

export const POST = route({ body, limit: { name: 'login', max: 10, windowSeconds: 600 } }, async ({ body, ip, req }) => {
  const { session } = await login({ ...body, ip, userAgent: req.headers.get('user-agent') });
  const full = await findSession(session.token);
  const factor = needsSecondFactor(full!);
  const role = full!.user.role;
  const home = role === 'admin' || role === 'dispatcher' ? '/ops' : role === 'driver' ? '/driver' : full!.user.company ? '/business' : '/account';
  const res = NextResponse.json({ factor, home });
  res.cookies.set(SESSION_COOKIE, session.token, sessionCookie(session.expiresAt));
  return res;
});

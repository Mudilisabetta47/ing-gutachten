import { NextResponse } from 'next/server';
import { revokeSession, SESSION_COOKIE } from '@/server/auth/session';
import { route } from '@/server/http/route';

export const POST = route({}, async ({ req }) => {
  const token = req.cookies.get(SESSION_COOKIE)?.value;
  if (token) await revokeSession(token);
  const res = NextResponse.json({ ok: true });
  res.cookies.delete(SESSION_COOKIE);
  return res;
});

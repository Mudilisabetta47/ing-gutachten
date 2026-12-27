import 'server-only';
import { cookies } from 'next/headers';
import { cache } from 'react';
import { findSession, SESSION_COOKIE, type Session } from './session';

/** Session of the current request, deduplicated per render. */
export const currentSession = cache(async (): Promise<Session | null> => {
  const store = await cookies();
  return findSession(store.get(SESSION_COOKIE)?.value);
});

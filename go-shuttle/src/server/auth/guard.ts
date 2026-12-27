import 'server-only';
import { notFound } from 'next/navigation';
import { redirect } from '@/i18n/navigation';
import { currentSession } from './current';
import { can, type Permission } from './permissions';
import { needsSecondFactor, type Session } from './session';

/** Page guard: sign-in, second factor and role permission. */
export async function requirePage(locale: string, permission: Permission): Promise<Session> {
  const session = await currentSession();
  if (!session) redirect({ href: '/auth/login', locale: locale as 'de' });
  if (needsSecondFactor(session!)) redirect({ href: '/auth/two-factor', locale: locale as 'de' });
  if (!can(session!.user.role, permission)) notFound();
  return session!;
}

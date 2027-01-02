/** The acting party of a booking request, including staff booking for a company. */
import { eq } from 'drizzle-orm';
import { z } from 'zod';
import { isStaff } from '../auth/permissions';
import type { Session } from '../auth/session';
import { getDb } from '../db';
import { companies } from '../db/schema';
import { forbidden, notFound } from '../http/errors';
import { actorFromSession, onBehalfOf, type Actor } from './context';

export async function requestActor(url: URL, session: Session | null, ip: string): Promise<Actor> {
  const actor = actorFromSession(session, ip);
  const param = url.searchParams.get('company');
  if (!param) return actor;
  if (actor.role === 'guest' || !isStaff(actor.role)) throw forbidden();
  const [company] = await getDb().select().from(companies).where(eq(companies.id, z.uuid().parse(param)));
  if (!company) throw notFound();
  return onBehalfOf(actor, company);
}

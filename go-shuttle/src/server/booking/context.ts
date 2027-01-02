import type { Session } from '../auth/session';
import type { CompanyRole, Role } from '../auth/permissions';

/** Who is acting. Guests have no user id. */
export type Actor = {
  userId: string | null;
  role: Role | 'guest';
  company: { id: string; role: CompanyRole; status: 'pending' | 'active' | 'suspended'; requiresApproval: boolean; costCenterId: string | null } | null;
  ip?: string | null;
};

export const guest = (ip?: string): Actor => ({ userId: null, role: 'guest', company: null, ip });

/** Staff may book for a company: they act with that company's terms. */
export function onBehalfOf(actor: Actor, company: { id: string; status: 'pending' | 'active' | 'suspended' } | null): Actor {
  if (!company) return actor;
  return { ...actor, company: { id: company.id, role: 'owner', status: company.status, requiresApproval: false, costCenterId: null } };
}

export function actorFromSession(session: Session | null, ip?: string): Actor {
  if (!session) return guest(ip);
  const { user } = session;
  return { userId: user.id, role: user.role, company: user.company, ip };
}

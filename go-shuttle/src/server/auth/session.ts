import { and, eq, gt, ne } from 'drizzle-orm';
import { getDb } from '../db';
import { companies, companyMembers, sessions, users } from '../db/schema';
import { env } from '../env';
import { randomToken, sha256 } from '../security/crypto';
import { isStaff, type CompanyRole, type Role } from './permissions';

export const SESSION_COOKIE = 'gs_session';

export type SessionUser = {
  id: string;
  email: string;
  role: Role;
  firstName: string;
  lastName: string;
  phone: string | null;
  locale: string;
  totpEnabled: boolean;
  emailVerified: boolean;
  company: { id: string; name: string; role: CompanyRole; status: 'pending' | 'active' | 'suspended'; requiresApproval: boolean; costCenterId: string | null } | null;
};

export type Session = {
  tokenHash: string;
  mfaVerified: boolean;
  expiresAt: Date;
  user: SessionUser;
};

export async function createSession(userId: string, opts: { mfaVerified?: boolean; ip?: string | null; userAgent?: string | null } = {}) {
  const token = randomToken();
  const expiresAt = new Date(Date.now() + env().SESSION_TTL_HOURS * 3600_000);
  await getDb()
    .insert(sessions)
    .values({
      tokenHash: sha256(token),
      userId,
      mfaVerified: opts.mfaVerified ?? false,
      expiresAt,
      ip: opts.ip ?? null,
      userAgent: opts.userAgent?.slice(0, 300) ?? null,
    });
  return { token, expiresAt };
}

export async function findSession(token: string | undefined | null): Promise<Session | null> {
  if (!token) return null;
  const tokenHash = sha256(token);
  const db = getDb();
  const [row] = await db
    .select({ session: sessions, user: users, member: companyMembers, company: companies })
    .from(sessions)
    .innerJoin(users, eq(sessions.userId, users.id))
    .leftJoin(companyMembers, and(eq(companyMembers.userId, users.id), eq(companyMembers.active, true)))
    .leftJoin(companies, eq(companies.id, companyMembers.companyId))
    .where(and(eq(sessions.tokenHash, tokenHash), gt(sessions.expiresAt, new Date()), eq(users.active, true)))
    .limit(1);
  if (!row) return null;

  // Touch at most every five minutes to avoid a write per request.
  if (Date.now() - row.session.lastSeenAt.getTime() > 5 * 60_000) {
    await db.update(sessions).set({ lastSeenAt: new Date() }).where(eq(sessions.tokenHash, tokenHash));
  }

  const { user, member, company } = row;
  return {
    tokenHash,
    mfaVerified: row.session.mfaVerified,
    expiresAt: row.session.expiresAt,
    user: {
      id: user.id,
      email: user.email,
      role: user.role,
      firstName: user.firstName,
      lastName: user.lastName,
      phone: user.phone,
      locale: user.locale,
      totpEnabled: Boolean(user.totpEnabledAt),
      emailVerified: Boolean(user.emailVerifiedAt),
      company:
        member && company
          ? {
              id: company.id,
              name: company.name,
              role: member.role,
              status: company.status,
              requiresApproval: member.requiresApproval,
              costCenterId: member.costCenterId,
            }
          : null,
    },
  };
}

/**
 * Staff accounts may only act once the session passed a second factor.
 * `STAFF_REQUIRE_2FA=false` exists for local development only.
 */
export function needsSecondFactor(session: Session): 'verify' | 'enroll' | null {
  if (session.mfaVerified) return null;
  if (session.user.totpEnabled) return 'verify';
  if (isStaff(session.user.role) && (env().NODE_ENV === 'production' || env().STAFF_REQUIRE_2FA === 'true')) return 'enroll';
  return null;
}

export async function markSessionVerified(tokenHash: string) {
  await getDb().update(sessions).set({ mfaVerified: true }).where(eq(sessions.tokenHash, tokenHash));
}

export async function revokeSession(token: string) {
  await getDb().delete(sessions).where(eq(sessions.tokenHash, sha256(token)));
}

export async function revokeAllSessions(userId: string, exceptTokenHash?: string) {
  await getDb()
    .delete(sessions)
    .where(exceptTokenHash ? and(eq(sessions.userId, userId), ne(sessions.tokenHash, exceptTokenHash)) : eq(sessions.userId, userId));
}

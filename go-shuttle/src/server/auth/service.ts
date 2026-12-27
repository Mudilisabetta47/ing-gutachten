/** Account lifecycle: registration, login with lockout, 2FA, password reset. */
import { and, eq, isNull, sql, gt } from 'drizzle-orm';
import { getDb, type DbOrTx } from '../db';
import { authTokens, users } from '../db/schema';
import { env } from '../env';
import { ApiError, badRequest, conflict, unauthorized } from '../http/errors';
import { enqueueNotification } from '../notifications/outbox';
import { decrypt, encrypt, hashPassword, randomToken, sha256, verifyPassword } from '../security/crypto';
import { createSession, markSessionVerified, revokeAllSessions } from './session';
import { newRecoveryCodes, newTotpSecret, totpUri, verifyTotp } from './totp';
import type { Role } from './permissions';

export const normalizeEmail = (email: string) => email.trim().toLowerCase();

export async function findUserByEmail(email: string, db: DbOrTx = getDb()) {
  const [user] = await db
    .select()
    .from(users)
    .where(sql`lower(${users.email}) = ${normalizeEmail(email)}`)
    .limit(1);
  return user ?? null;
}

export function assertPasswordStrength(password: string) {
  if (password.length < 10 || !/[a-zA-Z]/.test(password) || !/\d/.test(password)) throw badRequest('weak_password');
}

export async function createUser(
  input: { email: string; password?: string; firstName: string; lastName: string; phone?: string | null; role?: Role; locale?: string; verified?: boolean },
  db: DbOrTx = getDb(),
) {
  if (await findUserByEmail(input.email, db)) throw conflict('email_taken');
  if (input.password) assertPasswordStrength(input.password);
  const [user] = await db
    .insert(users)
    .values({
      email: normalizeEmail(input.email),
      passwordHash: input.password ? await hashPassword(input.password) : null,
      firstName: input.firstName,
      lastName: input.lastName,
      phone: input.phone ?? null,
      role: input.role ?? 'customer',
      locale: input.locale ?? 'de',
      emailVerifiedAt: input.verified ? new Date() : null,
    })
    .returning();
  return user!;
}

export async function issueAuthToken(userId: string, type: 'verify_email' | 'reset_password' | 'invite', ttlHours: number, db: DbOrTx = getDb()) {
  const token = randomToken();
  await db.insert(authTokens).values({ tokenHash: sha256(token), userId, type, expiresAt: new Date(Date.now() + ttlHours * 3600_000) });
  return token;
}

export async function consumeAuthToken(token: string, types: ('verify_email' | 'reset_password' | 'invite')[]) {
  const db = getDb();
  const [row] = await db
    .update(authTokens)
    .set({ usedAt: new Date() })
    .where(and(eq(authTokens.tokenHash, sha256(token)), isNull(authTokens.usedAt), gt(authTokens.expiresAt, new Date())))
    .returning();
  if (!row || !types.includes(row.type)) throw badRequest('invalid_token');
  return row;
}

export const localePrefix = (locale: string) => (locale === 'de' ? '' : `/${locale}`);

export async function register(input: { email: string; password: string; firstName: string; lastName: string; phone?: string; locale: string }) {
  const user = await createUser(input);
  const token = await issueAuthToken(user.id, 'verify_email', 48);
  await enqueueNotification({
    template: 'verify_email',
    to: user.email,
    locale: user.locale,
    data: { name: user.firstName, url: `${env().APP_URL}${localePrefix(user.locale)}/auth/verify?token=${token}` },
  });
  return user;
}

const MAX_FAILURES = 8;
// Used so that unknown e-mail addresses take as long as wrong passwords.
let dummyHash: Promise<string> | null = null;

export async function login(input: { email: string; password: string; ip?: string; userAgent?: string | null }) {
  const db = getDb();
  const user = await findUserByEmail(input.email);
  if (!user || !user.passwordHash || !user.active) {
    dummyHash ??= hashPassword('timing-equaliser-1');
    await verifyPassword(input.password, await dummyHash);
    throw unauthorized('invalid_credentials');
  }
  if (user.lockedUntil && user.lockedUntil > new Date()) throw new ApiError(429, 'account_locked');
  if (!(await verifyPassword(input.password, user.passwordHash))) {
    const failures = user.failedLoginCount + 1;
    await db
      .update(users)
      .set({ failedLoginCount: failures, lockedUntil: failures >= MAX_FAILURES ? new Date(Date.now() + 15 * 60_000) : null })
      .where(eq(users.id, user.id));
    throw unauthorized('invalid_credentials');
  }
  await db.update(users).set({ failedLoginCount: 0, lockedUntil: null }).where(eq(users.id, user.id));
  const session = await createSession(user.id, { ip: input.ip, userAgent: input.userAgent });
  return { user, session };
}

export async function beginTotpEnrollment(userId: string) {
  const db = getDb();
  const [user] = await db.select().from(users).where(eq(users.id, userId));
  if (!user) throw unauthorized();
  if (user.totpEnabledAt) throw conflict('totp_already_enabled');
  const secret = newTotpSecret();
  await db.update(users).set({ totpSecretEnc: encrypt(secret) }).where(eq(users.id, userId));
  return { secret, uri: totpUri(secret, user.email) };
}

/** Confirms enrollment or verifies a login; both mark the session as second-factor verified. */
export async function verifySecondFactor(userId: string, sessionTokenHash: string, code: string) {
  const db = getDb();
  const [user] = await db.select().from(users).where(eq(users.id, userId));
  if (!user?.totpSecretEnc) throw badRequest('totp_not_configured');
  if (user.lockedUntil && user.lockedUntil > new Date()) throw new ApiError(429, 'account_locked');

  const cleaned = code.replace(/\s/g, '').toLowerCase();
  let recoveryCodes: string[] | undefined;

  if (user.totpEnabledAt && cleaned.length === 10 && user.recoveryCodeHashes.includes(sha256(cleaned))) {
    await db
      .update(users)
      .set({ recoveryCodeHashes: user.recoveryCodeHashes.filter((h) => h !== sha256(cleaned)) })
      .where(eq(users.id, userId));
  } else {
    const step = verifyTotp(decrypt(user.totpSecretEnc), cleaned, user.totpLastStep);
    if (step === null) {
      const failures = user.failedLoginCount + 1;
      await db
        .update(users)
        .set({ failedLoginCount: failures, lockedUntil: failures >= MAX_FAILURES ? new Date(Date.now() + 15 * 60_000) : null })
        .where(eq(users.id, userId));
      throw unauthorized('invalid_code');
    }
    const update: Partial<typeof users.$inferInsert> = { totpLastStep: step, failedLoginCount: 0, lockedUntil: null };
    if (!user.totpEnabledAt) {
      const generated = newRecoveryCodes();
      recoveryCodes = generated.codes;
      update.totpEnabledAt = new Date();
      update.recoveryCodeHashes = generated.hashes;
    }
    await db.update(users).set(update).where(eq(users.id, userId));
  }
  await markSessionVerified(sessionTokenHash);
  return { recoveryCodes };
}

export async function requestPasswordReset(email: string) {
  const user = await findUserByEmail(email);
  if (!user || !user.active) return; // never reveal whether an account exists
  const token = await issueAuthToken(user.id, 'reset_password', 2);
  await enqueueNotification({
    template: 'reset_password',
    to: user.email,
    locale: user.locale,
    data: { name: user.firstName, url: `${env().APP_URL}${localePrefix(user.locale)}/auth/reset?token=${token}` },
  });
}

export async function resetPassword(token: string, password: string) {
  assertPasswordStrength(password);
  const row = await consumeAuthToken(token, ['reset_password', 'invite']);
  await getDb()
    .update(users)
    .set({ passwordHash: await hashPassword(password), emailVerifiedAt: sql`coalesce(${users.emailVerifiedAt}, now())`, failedLoginCount: 0, lockedUntil: null })
    .where(eq(users.id, row.userId));
  await revokeAllSessions(row.userId);
}

export async function verifyEmail(token: string) {
  const row = await consumeAuthToken(token, ['verify_email']);
  await getDb().update(users).set({ emailVerifiedAt: new Date() }).where(eq(users.id, row.userId));
}

export async function changePassword(userId: string, current: string, next: string, keepTokenHash: string) {
  const [user] = await getDb().select().from(users).where(eq(users.id, userId));
  if (!user?.passwordHash || !(await verifyPassword(current, user.passwordHash))) throw unauthorized('invalid_credentials');
  assertPasswordStrength(next);
  await getDb().update(users).set({ passwordHash: await hashPassword(next) }).where(eq(users.id, userId));
  await revokeAllSessions(userId, keepTokenHash);
}

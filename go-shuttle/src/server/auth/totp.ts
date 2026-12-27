import { Secret, TOTP } from 'otpauth';
import { randomBytes } from 'node:crypto';
import { sha256 } from '../security/crypto';

const make = (secret: string, label: string) =>
  new TOTP({ issuer: 'GO-SHUTTLE', label, algorithm: 'SHA1', digits: 6, period: 30, secret: Secret.fromBase32(secret) });

export const newTotpSecret = () => new Secret({ size: 20 }).base32;

export const totpUri = (secret: string, email: string) => make(secret, email).toString();

/**
 * Returns the matched time step (for replay protection) or null.
 * A code is accepted once: the caller stores the step and rejects ≤ last step.
 */
export function verifyTotp(secret: string, code: string, lastStep: number | null, now = Date.now()): number | null {
  if (!/^\d{6}$/.test(code)) return null;
  const delta = make(secret, 'verify').validate({ token: code, window: 1, timestamp: now });
  if (delta === null) return null;
  const step = Math.floor(now / 30_000) + delta;
  if (lastStep !== null && step <= lastStep) return null;
  return step;
}

export function newRecoveryCodes(count = 8) {
  const codes = Array.from({ length: count }, () => randomBytes(5).toString('hex'));
  return { codes, hashes: codes.map(sha256) };
}

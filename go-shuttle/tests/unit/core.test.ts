import { describe, expect, it } from 'vitest';
import { can, companyCan } from '@/server/auth/permissions';
import { newTotpSecret, verifyTotp } from '@/server/auth/totp';
import { easterSunday, germanHolidays } from '@/server/pricing/holidays';
import { decrypt, encrypt, hashPassword, verifyPassword } from '@/server/security/crypto';
import { rateLimit, resetRateLimits } from '@/server/security/rate-limit';
import { sniffMime } from '@/server/storage';
import { assertSameOrigin } from '@/server/http/route';
import { berlinParts, berlinToUtc } from '@/shared/time';

describe('time and holidays', () => {
  it('converts Berlin wall-clock time across daylight saving', () => {
    expect(berlinToUtc('2027-01-15T12:00').toISOString()).toBe('2027-01-15T11:00:00.000Z');
    expect(berlinToUtc('2027-07-15T12:00').toISOString()).toBe('2027-07-15T10:00:00.000Z');
    expect(berlinParts(berlinToUtc('2027-03-28T04:30')).time).toBe('04:30');
  });

  it('computes Easter and state-specific holidays', () => {
    expect([2024, 2025, 2026, 2027].map(easterSunday)).toEqual(['2024-03-31', '2025-04-20', '2026-04-05', '2027-03-28']);
    expect(germanHolidays(2027, 'HB').has('2027-10-31')).toBe(true);
    expect(germanHolidays(2027, 'BY').has('2027-10-31')).toBe(false);
    expect(germanHolidays(2027, 'BY').has('2027-01-06')).toBe(true);
    expect(germanHolidays(2027, 'HB').has('2027-03-26')).toBe(true);
    expect(germanHolidays(2027, 'SN').has('2027-11-17')).toBe(true);
  });
});

describe('security primitives', () => {
  it('encrypts with authentication', () => {
    const secret = encrypt('L-123456');
    expect(secret).not.toContain('123456');
    expect(decrypt(secret)).toBe('L-123456');
    const tampered = Buffer.from(secret, 'base64url');
    tampered[tampered.length - 1]! ^= 1;
    expect(() => decrypt(tampered.toString('base64url'))).toThrow();
  });

  it('hashes passwords with a salt', async () => {
    const a = await hashPassword('Correct-Horse-9');
    expect(a).not.toBe(await hashPassword('Correct-Horse-9'));
    expect(await verifyPassword('Correct-Horse-9', a)).toBe(true);
    expect(await verifyPassword('wrong', a)).toBe(false);
  });

  it('matches the RFC 6238 test vector and rejects replays', () => {
    const secret = 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ';
    const step = verifyTotp(secret, '287082', null, 59_000);
    expect(step).toBe(1);
    expect(verifyTotp(secret, '287082', step, 59_000)).toBeNull();
    expect(verifyTotp(secret, '000000', null, 59_000)).toBeNull();
    expect(newTotpSecret()).toMatch(/^[A-Z2-7]{32}$/);
  });

  it('limits repeated requests', async () => {
    resetRateLimits();
    for (let i = 0; i < 3; i++) expect((await rateLimit('k', 3, 60)).ok).toBe(true);
    expect((await rateLimit('k', 3, 60)).ok).toBe(false);
  });

  it('rejects cross-origin state changes', () => {
    const post = (headers: Record<string, string>) => new Request('http://localhost:3000/api/x', { method: 'POST', headers: { host: 'localhost:3000', ...headers } });
    expect(() => assertSameOrigin(post({ origin: 'https://evil.example' }))).toThrow();
    expect(() => assertSameOrigin(post({ 'sec-fetch-site': 'cross-site' }))).toThrow();
    expect(() => assertSameOrigin(post({ origin: 'http://localhost:3000' }))).not.toThrow();
  });

  it('identifies uploads by content, not by name', () => {
    expect(sniffMime(Buffer.from('%PDF-1.7'))).toBe('application/pdf');
    expect(sniffMime(Buffer.from('<script>alert(1)</script>'))).toBeNull();
  });
});

describe('roles', () => {
  it('keeps pricing, finance and user management away from dispatchers', () => {
    expect(can('dispatcher', 'ops.dispatch')).toBe(true);
    for (const p of ['ops.pricing', 'ops.finance', 'ops.users', 'ops.audit', 'ops.companies'] as const) expect(can('dispatcher', p)).toBe(false);
    expect(can('customer', 'ops.access')).toBe(false);
    expect(can('driver', 'ops.access')).toBe(false);
    expect(can('admin', 'ops.pricing')).toBe(true);
  });

  it('restricts company travellers', () => {
    expect(companyCan('traveller', 'book')).toBe(true);
    expect(companyCan('traveller', 'bookings.viewAll')).toBe(false);
    expect(companyCan('traveller', 'bookings.approve')).toBe(false);
    expect(companyCan('booker', 'apikeys.manage')).toBe(false);
  });
});

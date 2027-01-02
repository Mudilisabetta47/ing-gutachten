/** Test databases are derived from your own DATABASE_URL: no credentials in the source. */
import { existsSync, readFileSync } from 'node:fs';
import { parseEnv } from 'node:util';

export function testDatabaseUrl(suffix: 'test' | 'e2e', explicit?: string) {
  if (explicit) return explicit;
  const base = process.env.DATABASE_URL ?? (existsSync('.env') ? parseEnv(readFileSync('.env', 'utf8')).DATABASE_URL : undefined);
  if (!base) throw new Error(`Set DATABASE_URL (or ${suffix === 'test' ? 'TEST' : 'E2E'}_DATABASE_URL) – see .env.example`);
  const url = new URL(base);
  url.pathname = `${url.pathname.replace(/_(test|e2e)$/, '')}_${suffix}`;
  return url.toString();
}

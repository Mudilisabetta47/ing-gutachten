import { execSync } from 'node:child_process';
import Redis from 'ioredis';
import pg from 'pg';
import { E2E_ENV } from '../../playwright.config';

/** Fresh schema with test data and empty cache/rate limits before every run. */
export default async function setup() {
  const url = new URL(E2E_ENV.DATABASE_URL);
  if (!/(e2e|test)/.test(url.pathname)) throw new Error('E2E database name must contain "e2e" or "test".');
  const pool = new pg.Pool({ connectionString: E2E_ENV.DATABASE_URL, max: 1 });
  await pool.query('drop schema if exists public cascade; create schema public; drop schema if exists drizzle cascade;');
  await pool.end();
  const env = { ...process.env, ...E2E_ENV };
  execSync('npx tsx scripts/migrate.ts', { env, stdio: 'pipe' });
  execSync('npx tsx scripts/seed.ts --demo', { env, stdio: 'pipe' });
  const redis = new Redis(E2E_ENV.REDIS_URL);
  await redis.flushdb();
  await redis.quit();
}

import { drizzle } from 'drizzle-orm/node-postgres';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import pg from 'pg';
import { testDatabaseUrl } from './db-url';

/** Recreates the test database schema from the real migrations. */
export default async function setup() {
  const url = testDatabaseUrl('test', process.env.TEST_DATABASE_URL);
  if (!/test/.test(new URL(url).pathname)) throw new Error('Refusing to reset a database whose name does not contain "test".');
  const pool = new pg.Pool({ connectionString: url, max: 1 });
  await pool.query('drop schema if exists public cascade; create schema public; drop schema if exists drizzle cascade;');
  await migrate(drizzle(pool), { migrationsFolder: 'drizzle' });
  await pool.end();
}

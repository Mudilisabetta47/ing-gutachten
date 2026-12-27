import { drizzle, type NodePgDatabase } from 'drizzle-orm/node-postgres';
import pg from 'pg';
import { env } from '../env';
import * as schema from './schema';

export type Database = NodePgDatabase<typeof schema>;
export type Tx = Parameters<Parameters<Database['transaction']>[0]>[0];
export type DbOrTx = Database | Tx;

// Survive hot reloads in development without exhausting the connection pool.
const globalForDb = globalThis as unknown as { gsPool?: pg.Pool; gsDb?: Database };

export function getPool(): pg.Pool {
  if (!globalForDb.gsPool) {
    globalForDb.gsPool = new pg.Pool({ connectionString: env().DATABASE_URL, max: 10 });
    globalForDb.gsPool.on('error', (err) => console.error('[db] idle client error', err.message));
  }
  return globalForDb.gsPool;
}

export function getDb(): Database {
  if (!globalForDb.gsDb) globalForDb.gsDb = drizzle(getPool(), { schema });
  return globalForDb.gsDb;
}

export async function closeDb() {
  if (globalForDb.gsPool) await globalForDb.gsPool.end();
  globalForDb.gsPool = undefined;
  globalForDb.gsDb = undefined;
}

export { schema };

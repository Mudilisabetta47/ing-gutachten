import { getDb, type DbOrTx } from './db';
import { auditLogs } from './db/schema';

export type AuditEntry = {
  actorUserId: string | null;
  action: string;
  entity: string;
  entityId?: string | null;
  data?: Record<string, unknown>;
  ip?: string | null;
};

const SENSITIVE = /password|secret|token|hash|enc$|signature/i;

function redact(data: Record<string, unknown> | undefined) {
  if (!data) return undefined;
  return Object.fromEntries(Object.entries(data).map(([k, v]) => [k, SENSITIVE.test(k) ? '[redacted]' : v]));
}

export async function audit(entry: AuditEntry, db: DbOrTx = getDb()) {
  await db.insert(auditLogs).values({ ...entry, data: redact(entry.data) });
}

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

const plain = (v: unknown) => JSON.stringify(v instanceof Date ? v.toISOString() : (v ?? null));

/** Field-by-field before/after values for the change log. Secrets are never recorded. */
export function changes(before: Record<string, unknown> | null | undefined, after: Record<string, unknown>) {
  const out: Record<string, [unknown, unknown]> = {};
  for (const [key, value] of Object.entries(after)) {
    if (value === undefined) continue;
    const previous = before?.[key];
    if (plain(previous) === plain(value)) continue;
    out[key] = SENSITIVE.test(key) ? ['[redacted]', '[redacted]'] : [previous ?? null, value];
  }
  return out;
}

export async function audit(entry: AuditEntry, db: DbOrTx = getDb()) {
  await db.insert(auditLogs).values({ ...entry, data: redact(entry.data) });
}

import { desc, eq } from 'drizzle-orm';
import { getDb } from '@/server/db';
import { invoices } from '@/server/db/schema';
import { partnerRoute } from '@/server/http/partner';

export const GET = partnerRoute(async ({ actor }) => {
  const rows = await getDb().select().from(invoices).where(eq(invoices.companyId, actor.company!.id)).orderBy(desc(invoices.issuedAt)).limit(200);
  return { invoices: rows.map((i) => ({ number: i.number, type: i.type, status: i.status, grossCents: i.grossCents, issuedAt: i.issuedAt, dueAt: i.dueAt })) };
});

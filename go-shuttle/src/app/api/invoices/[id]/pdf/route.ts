import { eq } from 'drizzle-orm';
import { NextResponse } from 'next/server';
import { actorFromSession } from '@/server/booking/context';
import { canViewInvoice } from '@/server/invoicing/access';
import { getDb } from '@/server/db';
import { invoices } from '@/server/db/schema';
import { notFound } from '@/server/http/errors';
import { route } from '@/server/http/route';
import { invoicePdf } from '@/server/invoicing/service';

export const GET = route<undefined, { id: string }>({ auth: 'optional', limit: { name: 'invoice-pdf', max: 60, windowSeconds: 600 } }, async ({ req, params, session }) => {
  if (!/^[0-9a-f-]{36}$/i.test(params.id)) throw notFound();
  const [invoice] = await getDb().select().from(invoices).where(eq(invoices.id, params.id));
  if (!invoice || !(await canViewInvoice(invoice, actorFromSession(session), req.nextUrl.searchParams.get('token')))) throw notFound();
  const pdf = await invoicePdf(invoice);
  return new NextResponse(new Uint8Array(pdf), {
    headers: { 'content-type': 'application/pdf', 'content-disposition': `inline; filename="${invoice.number}.pdf"`, 'cache-control': 'private, no-store' },
  });
});

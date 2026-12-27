import { eq } from 'drizzle-orm';
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { can } from '@/server/auth/permissions';
import { actorFromSession } from '@/server/booking/context';
import { getDb } from '@/server/db';
import { documents } from '@/server/db/schema';
import { deleteDocument, readDocument } from '@/server/documents/service';
import { forbidden, notFound } from '@/server/http/errors';
import { route } from '@/server/http/route';

async function authorise(id: string, role: Parameters<typeof can>[0]) {
  const [doc] = await getDb().select().from(documents).where(eq(documents.id, z.uuid().parse(id)));
  if (!doc) throw notFound();
  if (!can(role, doc.ownerType === 'driver' ? 'ops.drivers' : 'ops.fleet')) throw forbidden();
}

export const GET = route<undefined, { id: string }>({ auth: 'ops.access' }, async ({ params, session, ip }) => {
  await authorise(params.id, session!.user.role);
  const { row, data } = await readDocument(params.id, actorFromSession(session, ip));
  return new NextResponse(new Uint8Array(data), {
    headers: { 'content-type': row.mime, 'content-disposition': `inline; filename*=UTF-8''${encodeURIComponent(row.filename)}`, 'cache-control': 'private, no-store', 'content-security-policy': "default-src 'none'; img-src 'self'; style-src 'unsafe-inline'; sandbox" },
  });
});

export const DELETE = route<undefined, { id: string }>({ auth: 'ops.access' }, async ({ params, session, ip }) => {
  await authorise(params.id, session!.user.role);
  await deleteDocument(params.id, actorFromSession(session, ip));
});

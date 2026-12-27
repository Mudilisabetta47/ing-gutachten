import { and, desc, eq } from 'drizzle-orm';
import { audit } from '../audit';
import type { Actor } from '../booking/context';
import { getDb } from '../db';
import { documents } from '../db/schema';
import { badRequest, notFound } from '../http/errors';
import { deleteFile, getFile, putFile, sniffMime } from '../storage';

export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;
export type OwnerType = 'vehicle' | 'driver' | 'company' | 'damage';

export const listDocuments = (ownerType: OwnerType, ownerId: string) =>
  getDb().select().from(documents).where(and(eq(documents.ownerType, ownerType), eq(documents.ownerId, ownerId))).orderBy(desc(documents.createdAt));

export async function uploadDocument(input: { ownerType: OwnerType; ownerId: string; kind: string; validUntil: string | null; file: File }, actor: Actor) {
  if (input.file.size > MAX_UPLOAD_BYTES) throw badRequest('file_too_large');
  const data = Buffer.from(await input.file.arrayBuffer());
  const mime = sniffMime(data);
  if (!mime) throw badRequest('file_type');
  const storageKey = await putFile(`documents/${input.ownerType}`, data);
  const [row] = await getDb()
    .insert(documents)
    .values({
      ownerType: input.ownerType,
      ownerId: input.ownerId,
      kind: input.kind,
      filename: input.file.name.replace(/[^\p{L}\p{N}._ -]/gu, '_').slice(0, 120) || 'document',
      mime,
      sizeBytes: data.length,
      storageKey,
      validUntil: input.validUntil || null,
      uploadedByUserId: actor.userId,
    })
    .returning();
  await audit({ actorUserId: actor.userId, action: 'document.uploaded', entity: input.ownerType, entityId: input.ownerId, data: { kind: input.kind }, ip: actor.ip });
  return row!;
}

export async function readDocument(id: string, actor: Actor) {
  const [row] = await getDb().select().from(documents).where(eq(documents.id, id));
  if (!row) throw notFound();
  await audit({ actorUserId: actor.userId, action: 'document.accessed', entity: row.ownerType, entityId: row.ownerId, data: { documentId: id }, ip: actor.ip });
  return { row, data: await getFile(row.storageKey) };
}

export async function deleteDocument(id: string, actor: Actor) {
  const [row] = await getDb().delete(documents).where(eq(documents.id, id)).returning();
  if (!row) throw notFound();
  await deleteFile(row.storageKey);
  await audit({ actorUserId: actor.userId, action: 'document.deleted', entity: row.ownerType, entityId: row.ownerId, data: { kind: row.kind }, ip: actor.ip });
}

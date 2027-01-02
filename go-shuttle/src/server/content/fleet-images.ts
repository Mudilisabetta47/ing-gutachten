/** Photographs of vehicle classes, uploaded by administrators. */
import { eq } from 'drizzle-orm';
import sharp from 'sharp';
import { audit } from '../audit';
import type { Actor } from '../booking/context';
import { getDb } from '../db';
import { vehicleClasses } from '../db/schema';
import { badRequest, notFound } from '../http/errors';
import { invalidate } from '../redis';
import { deleteFile, getFile, putFile, sniffMime } from '../storage';

export const MAX_PHOTO_BYTES = 12 * 1024 * 1024;

async function classById(id: string) {
  const [row] = await getDb().select().from(vehicleClasses).where(eq(vehicleClasses.id, id));
  if (!row) throw notFound();
  return row;
}

/**
 * Re-encodes every upload: a bounded size for fast pages, and no metadata such
 * as the GPS position of the parking spot.
 */
export async function uploadClassPhoto(classId: string, file: File, actor: Actor) {
  if (file.size > MAX_PHOTO_BYTES) throw badRequest('file_too_large');
  const data = Buffer.from(await file.arrayBuffer());
  const mime = sniffMime(data);
  if (!mime || mime === 'application/pdf') throw badRequest('file_type');
  const current = await classById(classId);
  let output: Buffer;
  try {
    const image = sharp(data, { limitInputPixels: 50_000_000 }).rotate();
    const meta = await image.metadata();
    if ((meta.width ?? 0) < 800) throw badRequest('image_too_small');
    output = await image.resize({ width: 2400, height: 2400, fit: 'inside', withoutEnlargement: true }).jpeg({ quality: 82, mozjpeg: true }).toBuffer();
  } catch (error) {
    if ((error as { code?: string }).code === 'image_too_small') throw error;
    throw badRequest('file_type');
  }
  const key = await putFile('fleet', output);
  await getDb().update(vehicleClasses).set({ imageKey: key }).where(eq(vehicleClasses.id, classId));
  if (current.imageKey) await deleteFile(current.imageKey);
  await invalidate('vehicle-classes');
  await audit({ actorUserId: actor.userId, action: 'vehicleClasses.photo_uploaded', entity: 'vehicleClasses', entityId: classId, ip: actor.ip });
}

export async function removeClassPhoto(classId: string, actor: Actor) {
  const current = await classById(classId);
  if (!current.imageKey) return;
  await getDb().update(vehicleClasses).set({ imageKey: null }).where(eq(vehicleClasses.id, classId));
  await deleteFile(current.imageKey);
  await invalidate('vehicle-classes');
  await audit({ actorUserId: actor.userId, action: 'vehicleClasses.photo_removed', entity: 'vehicleClasses', entityId: classId, ip: actor.ip });
}

/** The public bytes of a class photo; the token changes with every upload. */
export async function readClassPhoto(classId: string, token: string) {
  const current = await classById(classId);
  if (!current.imageKey?.endsWith(`/${token}.bin`)) throw notFound();
  return getFile(current.imageKey);
}

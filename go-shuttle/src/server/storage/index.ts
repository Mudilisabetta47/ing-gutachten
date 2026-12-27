/**
 * Private file storage. Contents are encrypted before they leave the process;
 * there are no public URLs – downloads go through authorised route handlers.
 */
import { GetObjectCommand, PutObjectCommand, DeleteObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { env } from '../env';
import { decryptBuffer, encryptBuffer, randomToken } from '../security/crypto';

let s3: S3Client | null = null;

function s3Client() {
  const e = env();
  if (!e.S3_BUCKET) return null;
  s3 ??= new S3Client({
    region: e.S3_REGION,
    endpoint: e.S3_ENDPOINT,
    forcePathStyle: e.S3_FORCE_PATH_STYLE === 'true',
    credentials: e.S3_ACCESS_KEY_ID && e.S3_SECRET_ACCESS_KEY ? { accessKeyId: e.S3_ACCESS_KEY_ID, secretAccessKey: e.S3_SECRET_ACCESS_KEY } : undefined,
  });
  return s3;
}

function localPath(key: string) {
  const root = resolve(env().STORAGE_DIR);
  const path = resolve(join(root, key));
  if (!path.startsWith(root + '/')) throw new Error('Invalid storage key');
  return path;
}

export async function putFile(prefix: string, data: Buffer): Promise<string> {
  const key = `${prefix}/${new Date().getUTCFullYear()}/${randomToken(18)}.bin`;
  const body = encryptBuffer(data);
  const client = s3Client();
  if (client) {
    await client.send(new PutObjectCommand({ Bucket: env().S3_BUCKET, Key: key, Body: body }));
  } else {
    const path = localPath(key);
    await mkdir(dirname(path), { recursive: true });
    await writeFile(path, body);
  }
  return key;
}

export async function getFile(key: string): Promise<Buffer> {
  const client = s3Client();
  if (client) {
    const res = await client.send(new GetObjectCommand({ Bucket: env().S3_BUCKET, Key: key }));
    return decryptBuffer(Buffer.from(await res.Body!.transformToByteArray()));
  }
  return decryptBuffer(await readFile(localPath(key)));
}

export async function deleteFile(key: string) {
  const client = s3Client();
  if (client) await client.send(new DeleteObjectCommand({ Bucket: env().S3_BUCKET, Key: key }));
  else await rm(localPath(key), { force: true });
}

/** Accepts only file types whose magic bytes match the declared type. */
export function sniffMime(data: Buffer): 'application/pdf' | 'image/jpeg' | 'image/png' | 'image/webp' | null {
  if (data.subarray(0, 5).toString('latin1') === '%PDF-') return 'application/pdf';
  if (data[0] === 0xff && data[1] === 0xd8 && data[2] === 0xff) return 'image/jpeg';
  if (data.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'image/png';
  if (data.subarray(0, 4).toString('latin1') === 'RIFF' && data.subarray(8, 12).toString('latin1') === 'WEBP') return 'image/webp';
  return null;
}

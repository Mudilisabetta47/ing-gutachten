/** BullMQ wake-up queue. Without Redis the worker polls the outbox instead. */
import { Queue } from 'bullmq';
import { env } from './env';

export const QUEUE_NAME = 'go-shuttle';

const globalForQueue = globalThis as unknown as { gsQueue?: Queue };

export function redisConnection() {
  const url = new URL(env().REDIS_URL!);
  return {
    host: url.hostname,
    port: Number(url.port || 6379),
    username: url.username || undefined,
    password: url.password ? decodeURIComponent(url.password) : undefined,
    db: url.pathname.length > 1 ? Number(url.pathname.slice(1)) : 0,
    tls: url.protocol === 'rediss:' ? {} : undefined,
  };
}

export async function kickWorker(): Promise<boolean> {
  if (!env().REDIS_URL) return false;
  globalForQueue.gsQueue ??= new Queue(QUEUE_NAME, { connection: redisConnection() });
  await globalForQueue.gsQueue.add('outbox', {}, { removeOnComplete: true, removeOnFail: 100 });
  // Only rely on the queue when a worker is actually listening.
  return (await globalForQueue.gsQueue.getWorkersCount()) > 0;
}

export async function closeQueue() {
  await globalForQueue.gsQueue?.close();
  globalForQueue.gsQueue = undefined;
}

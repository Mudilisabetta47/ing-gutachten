import Redis from 'ioredis';
import { env } from './env';

const globalForRedis = globalThis as unknown as { gsRedis?: Redis };

export function getRedis(): Redis | null {
  const url = env().REDIS_URL;
  if (!url) return null;
  if (!globalForRedis.gsRedis) {
    globalForRedis.gsRedis = new Redis(url, { maxRetriesPerRequest: 2, enableOfflineQueue: true });
    globalForRedis.gsRedis.on('error', (err) => console.error('[redis]', err.message));
  }
  return globalForRedis.gsRedis;
}

export async function closeRedis() {
  if (globalForRedis.gsRedis) await globalForRedis.gsRedis.quit();
  globalForRedis.gsRedis = undefined;
}

/** Small read-through cache; silently bypassed without Redis. */
export async function cached<T>(key: string, ttlSeconds: number, load: () => Promise<T>): Promise<T> {
  const redis = getRedis();
  if (!redis) return load();
  try {
    const hit = await redis.get(`gs:cache:${key}`);
    if (hit) return JSON.parse(hit) as T;
  } catch {
    return load();
  }
  const value = await load();
  redis.set(`gs:cache:${key}`, JSON.stringify(value), 'EX', ttlSeconds).catch(() => {});
  return value;
}

export async function invalidate(...keys: string[]) {
  const redis = getRedis();
  if (redis && keys.length) await redis.del(...keys.map((k) => `gs:cache:${k}`)).catch(() => {});
}

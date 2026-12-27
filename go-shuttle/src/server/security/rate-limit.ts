/**
 * Fixed-window rate limiter. Uses Redis when configured (shared across
 * instances) and an in-process map otherwise (development, single node).
 */
import { getRedis } from '../redis';

const memory = new Map<string, { count: number; resetAt: number }>();

export async function rateLimit(key: string, limit: number, windowSeconds: number): Promise<{ ok: boolean; retryAfter: number }> {
  const redis = getRedis();
  if (redis) {
    try {
      const k = `gs:rl:${key}`;
      const count = await redis.incr(k);
      if (count === 1) await redis.expire(k, windowSeconds);
      const ttl = count > limit ? await redis.ttl(k) : 0;
      return { ok: count <= limit, retryAfter: Math.max(ttl, 0) };
    } catch (err) {
      console.error('[rate-limit] redis unavailable, falling back to memory', (err as Error).message);
    }
  }
  const now = Date.now();
  const entry = memory.get(key);
  if (!entry || entry.resetAt <= now) {
    memory.set(key, { count: 1, resetAt: now + windowSeconds * 1000 });
    if (memory.size > 10_000) for (const [k, v] of memory) if (v.resetAt <= now) memory.delete(k);
    return { ok: true, retryAfter: 0 };
  }
  entry.count += 1;
  return { ok: entry.count <= limit, retryAfter: Math.ceil((entry.resetAt - now) / 1000) };
}

export function resetRateLimits() {
  memory.clear();
}

/**
 * Background worker: `npm run worker`. With REDIS_URL it is woken by BullMQ and
 * runs schedules through it; without Redis it polls.
 */
import { Worker, Queue } from 'bullmq';
import { closeDb } from '../server/db';
import { env } from '../server/env';
import { reportError } from '../server/monitoring';
import { processOutbox } from '../server/notifications/dispatch';
import { closeQueue, QUEUE_NAME, redisConnection } from '../server/queue';
import { closeRedis } from '../server/redis';
import { checkDelays, expireUnpaid, monthlyStatements, purge, sendExpiryDigest } from './jobs';

const JOBS: Record<string, { everyMs: number; run: () => Promise<unknown> }> = {
  outbox: { everyMs: 15_000, run: async () => { while ((await processOutbox()) > 0) { /* drain */ } } },
  delays: { everyMs: 60_000, run: checkDelays },
  unpaid: { everyMs: 15 * 60_000, run: expireUnpaid },
  statements: { everyMs: 6 * 3600_000, run: monthlyStatements },
  expiry: { everyMs: 6 * 3600_000, run: sendExpiryDigest },
  purge: { everyMs: 24 * 3600_000, run: purge },
};

async function runJob(name: string) {
  try {
    await (JOBS[name] ?? JOBS.outbox!).run();
  } catch (error) {
    reportError(error, { where: 'worker', job: name });
  }
}

const stops: (() => Promise<unknown>)[] = [];

if (env().REDIS_URL) {
  const queue = new Queue(QUEUE_NAME, { connection: redisConnection() });
  for (const [name, job] of Object.entries(JOBS)) await queue.upsertJobScheduler(`schedule-${name}`, { every: job.everyMs }, { name, opts: { removeOnComplete: true, removeOnFail: 100 } });
  const worker = new Worker(QUEUE_NAME, (job) => runJob(job.name), { connection: redisConnection(), concurrency: 1 });
  worker.on('error', (error) => reportError(error, { where: 'worker' }));
  stops.push(() => worker.close(), () => queue.close());
  console.log('Worker started (BullMQ).');
} else {
  for (const [name, job] of Object.entries(JOBS)) {
    let running = false;
    const tick = async () => {
      if (running) return;
      running = true;
      await runJob(name);
      running = false;
    };
    const timer = setInterval(tick, job.everyMs);
    stops.push(async () => clearInterval(timer));
    void tick();
  }
  console.log('Worker started (polling – set REDIS_URL for BullMQ).');
}

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.once(signal, async () => {
    await Promise.allSettled(stops.map((s) => s()));
    await Promise.allSettled([closeQueue(), closeRedis(), closeDb()]);
    process.exit(0);
  });
}

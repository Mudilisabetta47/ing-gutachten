/**
 * Live updates via Postgres LISTEN/NOTIFY. Events carry only topic, type and
 * ids; clients refetch data through authorised endpoints.
 */
import { sql } from 'drizzle-orm';
import pg from 'pg';
import { getDb } from '../db';
import { env } from '../env';
import { reportError } from '../monitoring';

const CHANNEL = 'gs_events';
export type RealtimeEvent = { topic: string; type: string; [key: string]: unknown };
type Listener = (event: RealtimeEvent) => void;

const globalForRt = globalThis as unknown as { gsListeners?: Set<Listener>; gsListenerClient?: Promise<pg.Client> | null };
const listeners = (globalForRt.gsListeners ??= new Set<Listener>());

export async function publish(event: RealtimeEvent) {
  try {
    await getDb().execute(sql`select pg_notify(${CHANNEL}, ${JSON.stringify(event)})`);
  } catch (error) {
    reportError(error, { where: 'realtime.publish' });
  }
}

/** One dedicated connection per process fans out to all open streams. */
function connect() {
  globalForRt.gsListenerClient ??= (async () => {
    const client = new pg.Client({ connectionString: env().DATABASE_URL });
    await client.connect();
    client.on('notification', (n) => {
      if (!n.payload) return;
      try {
        const event = JSON.parse(n.payload) as RealtimeEvent;
        for (const listener of listeners) listener(event);
      } catch (error) {
        reportError(error, { where: 'realtime.parse' });
      }
    });
    client.on('error', (error) => {
      reportError(error, { where: 'realtime.connection' });
      globalForRt.gsListenerClient = null;
    });
    await client.query(`listen ${CHANNEL}`);
    return client;
  })();
  return globalForRt.gsListenerClient;
}

/** Server-sent events stream for the given topics. */
export async function eventStream(topics: string[], signal: AbortSignal): Promise<Response> {
  await connect();
  const encoder = new TextEncoder();
  let cleanup = () => {};
  const stream = new ReadableStream({
    start(controller) {
      const send = (chunk: string) => {
        try {
          controller.enqueue(encoder.encode(chunk));
        } catch {
          cleanup();
        }
      };
      const listener: Listener = (event) => {
        if (topics.includes(event.topic)) send(`data: ${JSON.stringify(event)}\n\n`);
      };
      listeners.add(listener);
      const heartbeat = setInterval(() => send(': ping\n\n'), 25_000);
      cleanup = () => {
        clearInterval(heartbeat);
        listeners.delete(listener);
        cleanup = () => {};
      };
      signal.addEventListener('abort', () => {
        cleanup();
        try {
          controller.close();
        } catch {
          /* already closed */
        }
      });
      send('retry: 5000\n\n: connected\n\n');
    },
    cancel: () => cleanup(),
  });
  return new Response(stream, { headers: { 'content-type': 'text/event-stream; charset=utf-8', 'cache-control': 'no-cache, no-transform', 'x-accel-buffering': 'no' } });
}

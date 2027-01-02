/**
 * Central, validated access to environment configuration.
 * Evaluated lazily so `next build` works without runtime secrets.
 */
import { z } from 'zod';

const optional = z
  .string()
  .optional()
  .transform((v) => (v && v.trim() !== '' ? v.trim() : undefined));

const schema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  APP_URL: z.string().default('http://localhost:3000'),
  // No credentials here: without DATABASE_URL the local default relies on PGPASSWORD or peer auth.
  DATABASE_URL: z.string().default('postgres://localhost:5432/goshuttle'),
  REDIS_URL: optional,
  APP_SECRET: optional,
  ENCRYPTION_KEY: optional,
  SESSION_TTL_HOURS: z.coerce.number().positive().default(24 * 14),
  STAFF_REQUIRE_2FA: z.enum(['true', 'false']).default('true'),

  STRIPE_SECRET_KEY: optional,
  STRIPE_WEBHOOK_SECRET: optional,

  MAPS_PROVIDER: z.enum(['mapbox', 'google', 'dev', 'none']).optional(),
  ALLOW_DEV_MAPS: z.enum(['true', 'false']).default('false'),
  MAPBOX_TOKEN: optional,
  GOOGLE_MAPS_API_KEY: optional,

  SMTP_URL: optional,
  MAIL_FROM: z.string().default('GO-SHUTTLE <noreply@go-shuttle.de>'),
  MAIL_FILE_DIR: z.string().default('.data/mail'),
  TWILIO_ACCOUNT_SID: optional,
  TWILIO_AUTH_TOKEN: optional,
  TWILIO_FROM: optional,

  S3_ENDPOINT: optional,
  S3_REGION: z.string().default('eu-central-1'),
  S3_BUCKET: optional,
  S3_ACCESS_KEY_ID: optional,
  S3_SECRET_ACCESS_KEY: optional,
  S3_FORCE_PATH_STYLE: z.enum(['true', 'false']).default('false'),
  STORAGE_DIR: z.string().default('.data/storage'),

  ERROR_WEBHOOK_URL: optional,
  LOCATION_RETENTION_DAYS: z.coerce.number().int().positive().default(30),
});

export type Env = z.infer<typeof schema>;

let cache: Env | null = null;

export function env(): Env {
  if (cache) return cache;
  const parsed = schema.parse(process.env);
  if (parsed.NODE_ENV === 'production') {
    if (!process.env.DATABASE_URL) throw new Error('Missing required environment variable DATABASE_URL in production');
    for (const key of ['APP_SECRET', 'ENCRYPTION_KEY'] as const) {
      if (!parsed[key]) throw new Error(`Missing required environment variable ${key} in production`);
    }
  }
  cache = parsed;
  return parsed;
}

/** For tests only. */
export function resetEnvCache() {
  cache = null;
}

export function isProduction() {
  return env().NODE_ENV === 'production';
}

export function mapsProviderName(): 'mapbox' | 'google' | 'dev' | 'none' {
  const e = env();
  const explicit = e.MAPS_PROVIDER;
  if (explicit === 'mapbox') return e.MAPBOX_TOKEN ? 'mapbox' : 'none';
  if (explicit === 'google') return e.GOOGLE_MAPS_API_KEY ? 'google' : 'none';
  // The built-in gazetteer produces estimates only: in production it needs a second, explicit switch.
  if (explicit === 'dev' && e.NODE_ENV === 'production' && e.ALLOW_DEV_MAPS !== 'true') return 'none';
  if (explicit) return explicit;
  if (e.MAPBOX_TOKEN) return 'mapbox';
  if (e.GOOGLE_MAPS_API_KEY) return 'google';
  return e.NODE_ENV === 'production' ? 'none' : 'dev';
}

export function stripeConfigured() {
  return Boolean(env().STRIPE_SECRET_KEY && env().STRIPE_WEBHOOK_SECRET);
}

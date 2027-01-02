import { randomBytes } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';
import { testDatabaseUrl } from './tests/db-url';

const path = (p: string) => fileURLToPath(new URL(p, import.meta.url));

export default defineConfig({
  resolve: { alias: { '@': path('./src'), 'server-only': path('./tests/empty.ts') } },
  test: {
    environment: 'node',
    include: ['tests/unit/**/*.test.ts', 'tests/integration/**/*.test.ts'],
    // Integration tests share one database.
    fileParallelism: false,
    globalSetup: ['tests/global-setup.ts'],
    env: {
      NODE_ENV: 'test',
      DATABASE_URL: testDatabaseUrl('test', process.env.TEST_DATABASE_URL),
      REDIS_URL: '',
      APP_URL: 'http://localhost:3000',
      // Fresh keys for every run.
      APP_SECRET: randomBytes(32).toString('base64'),
      ENCRYPTION_KEY: randomBytes(32).toString('base64'),
      STRIPE_SECRET_KEY: 'sk_test_dummy',
      STRIPE_WEBHOOK_SECRET: 'whsec_test_dummy',
      MAPS_PROVIDER: 'dev',
      STORAGE_DIR: '.data/test-storage',
      MAIL_FILE_DIR: '.data/test-mail',
    },
  },
});

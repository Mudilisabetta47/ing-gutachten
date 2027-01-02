import { randomBytes } from 'node:crypto';
import { defineConfig, devices } from '@playwright/test';
import { testDatabaseUrl } from './tests/db-url';

// Generated once by the runner; worker processes inherit it through the environment.
process.env.E2E_SECRET ??= randomBytes(32).toString('base64');
process.env.E2E_KEY ??= randomBytes(32).toString('base64');
process.env.E2E_PASSWORD ??= `E2e-${randomBytes(9).toString('base64url')}-7`;

const PORT = 3100;
export const E2E_ENV = {
  DATABASE_URL: testDatabaseUrl('e2e', process.env.E2E_DATABASE_URL),
  REDIS_URL: process.env.E2E_REDIS_URL ?? 'redis://localhost:6379/3',
  APP_URL: `http://localhost:${PORT}`,
  APP_SECRET: process.env.E2E_SECRET,
  ENCRYPTION_KEY: process.env.E2E_KEY,
  DEMO_PASSWORD: process.env.E2E_PASSWORD,
  MAPS_PROVIDER: 'dev',
  ALLOW_DEV_MAPS: 'true',
  STORAGE_DIR: '.data/e2e-storage',
  MAIL_FILE_DIR: '.data/e2e-mail',
};

/** Runs against the production build: `npm run build && npm run test:e2e`. */
export default defineConfig({
  testDir: 'tests/e2e',
  workers: 1,
  timeout: 90_000,
  expect: { timeout: 15_000 },
  reporter: [['list']],
  globalSetup: './tests/e2e/global-setup.ts',
  use: { baseURL: `http://localhost:${PORT}`, locale: 'de-DE', timezoneId: 'Europe/Berlin', trace: 'retain-on-failure', screenshot: 'only-on-failure' },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } }, testIgnore: /mobile\.spec/ },
    { name: 'mobile', use: { ...devices['Pixel 7'] }, testMatch: /mobile\.spec/ },
  ],
  webServer: { command: `npx next start -p ${PORT}`, url: `http://localhost:${PORT}/robots.txt`, env: E2E_ENV, reuseExistingServer: false, timeout: 60_000 },
});

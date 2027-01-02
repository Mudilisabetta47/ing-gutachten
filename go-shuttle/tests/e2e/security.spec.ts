import { expect, test } from '@playwright/test';
import { signIn } from './helpers';

test('protected areas require a session', async ({ page, request }) => {
  for (const path of ['/ops', '/driver', '/account', '/business']) {
    await page.goto(path);
    await expect(page).toHaveURL(/\/auth\/login/);
  }
  expect((await request.get('/api/ops/console')).status()).toBe(401);
  expect((await request.get('/api/driver/chat')).status()).toBe(401);
});

test('roles cannot cross areas', async ({ page }) => {
  await signIn(page, 'kunde');
  expect((await page.goto('/ops'))!.status()).toBe(404);
  expect((await page.goto('/driver'))!.status()).toBe(404);
  expect((await page.request.get('/api/ops/console')).status()).toBe(403);
});

test('headers, CSRF, tracking and webhook protection', async ({ request }) => {
  const home = await request.get('/');
  expect(home.headers()['content-security-policy']).toMatch(/script-src 'self' 'nonce-/);
  expect(home.headers()['x-frame-options']).toBe('DENY');
  expect((await request.post('/api/contact', { data: {}, headers: { origin: 'https://evil.example' } })).status()).toBe(403);
  expect((await request.get('/api/track/00000000-0000-0000-0000-000000000000~forged')).status()).toBe(404);
  // Without configured keys the webhook refuses everything.
  expect((await request.post('/api/webhooks/stripe', { data: '{}' })).status()).toBe(503);
  const statuses = [];
  // A separate source address, so the lockout does not affect the other tests.
  const attacker = { 'x-forwarded-for': '203.0.113.7' };
  for (let i = 0; i < 12; i++) statuses.push((await request.post('/api/auth/login', { data: { email: 'x@example.com', password: 'wrong' }, headers: attacker })).status());
  expect(statuses).toContain(429);
});

import { expect, test } from '@playwright/test';
import { completeBooking, inHours, signIn } from './helpers';

test('company traveller books, owner approves, partner API reads it', async ({ browser, request }) => {
  const traveller = await (await browser.newContext()).newPage();
  await signIn(traveller, 'mitarbeiter');
  await traveller.goto('/business/book');
  await completeBooking(traveller, inHours(30));
  await traveller.waitForURL(/\/business\/bookings\/GS-/);
  const reference = /GS-[A-Z0-9]{6}/.exec(traveller.url())![0];
  await expect(traveller.getByText('Wartet auf Freigabe').first()).toBeVisible();

  const owner = await (await browser.newContext()).newPage();
  await signIn(owner, 'firma');
  await owner.goto('/business/approvals');
  await expect(owner.getByText(reference)).toBeVisible();
  await owner.getByRole('button', { name: 'Freigeben' }).click();
  await expect(owner.getByText('Nichts zu genehmigen.')).toBeVisible();

  const csv = await owner.request.get('/api/business/export?format=csv&locale=de');
  expect(csv.status()).toBe(200);
  expect(await csv.text()).toContain(reference);
  const pdf = await owner.request.get('/api/business/export?format=pdf&locale=de');
  expect((await pdf.body()).subarray(0, 5).toString()).toBe('%PDF-');

  await owner.goto('/business/api');
  await owner.getByLabel('Bezeichnung').fill('Testsystem');
  await owner.getByRole('button', { name: 'Schlüssel erzeugen' }).click();
  const key = (await owner.locator('code', { hasText: /^gs_live_[\w-]{20,}$/ }).textContent())!;
  const list = await request.get('/api/v1/bookings', { headers: { authorization: `Bearer ${key}` } });
  expect(list.status()).toBe(200);
  expect((await list.json()).bookings.map((b: { reference: string; status: string }) => `${b.reference}:${b.status}`)).toContain(`${reference}:confirmed`);
  expect((await request.get('/api/v1/bookings', { headers: { authorization: 'Bearer gs_live_wrong' } })).status()).toBe(401);
});

test('customer account: address book and profile', async ({ page }) => {
  await signIn(page, 'kunde');
  await expect(page).toHaveURL(/\/account$/);
  await page.goto('/account/addresses');
  await page.getByLabel('Bezeichnung').fill('Büro');
  await page.getByRole('combobox', { name: 'Adresse' }).fill('Hannover Haupt');
  await page.getByRole('option').first().click();
  await page.getByRole('button', { name: 'Speichern' }).click();
  await expect(page.getByRole('button', { name: 'Als Abholort buchen' })).toBeVisible();
  await page.goto('/account/payment');
  await expect(page.getByText('Online-Zahlung ist noch nicht eingerichtet')).toBeVisible();
});

test('dispatcher sees operations but no pricing, finance or users', async ({ page }) => {
  await signIn(page, 'dispo');
  const { enrolTwoFactor } = await import('./helpers');
  await enrolTwoFactor(page);
  await expect(page.getByRole('link', { name: 'Disposition' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Preise' })).toHaveCount(0);
  for (const path of ['/ops/pricing', '/ops/users', '/ops/invoices', '/ops/audit', '/ops/reports']) {
    expect((await page.goto(path))!.status()).toBe(404);
  }
  expect((await page.request.post('/api/ops/resources/extras', { data: {}, headers: { origin: 'http://localhost:3100' } })).status()).toBe(403);
  expect((await page.request.get('/api/ops/reports/export?type=invoices&month=2027-01')).status()).toBe(403);
  for (const path of ['/ops', '/ops/fleet', '/ops/drivers', '/ops/shifts', '/ops/support', '/ops/dispatch?view=week', '/ops/dispatch?view=month']) {
    expect((await page.goto(path))!.status(), path).toBe(200);
  }
});

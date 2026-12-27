import { expect, test } from '@playwright/test';
import { acceptCookies, completeBooking, inHours, signIn } from './helpers';

const noOverflow = async (page: import('@playwright/test').Page) => expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(1);

test('public pages fit a phone and the menu works', async ({ page }) => {
  await acceptCookies(page);
  for (const path of ['/en/terms', '/', '/leistungen/hochzeitsfahrten', '/fahrzeuge', '/standorte', '/faq']) {
    await page.goto(path);
    await noOverflow(page);
  }
  // Visiting /en stores the language preference; start fresh for the German menu.
  await page.context().clearCookies();
  await acceptCookies(page);
  await page.goto('/');
  await page.getByRole('button', { name: 'Menü' }).click();
  await page.locator('#mobile-menu').getByRole('link', { name: 'Fahrzeuge' }).click();
  await expect(page).toHaveURL(/\/fahrzeuge$/);
});

test('guest can book on a phone', async ({ page }) => {
  await acceptCookies(page);
  await page.goto('/buchen');
  await noOverflow(page);
  await completeBooking(page, inHours(48), { guest: { name: 'Mobil Test', email: 'mobil@example.com' } });
  await page.waitForURL(/\/buchung\/GS-/);
  await noOverflow(page);
});

test('driver app fits a phone', async ({ page }) => {
  await signIn(page, 'fahrerin');
  for (const path of ['/driver', '/driver/schedule', '/driver/vehicle', '/driver/chat']) {
    await page.goto(path);
    await noOverflow(page);
  }
});

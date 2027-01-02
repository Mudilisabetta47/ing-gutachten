import { expect, type Page } from '@playwright/test';
import { Secret, TOTP } from 'otpauth';

export const PASSWORD = process.env.E2E_PASSWORD!;
export const user = (name: string) => `${name}@test.go-shuttle.invalid`;

export async function acceptCookies(page: Page) {
  await page.context().addCookies([{ name: 'gs_cookie_notice', value: '1', domain: 'localhost', path: '/' }]);
}

export async function signIn(page: Page, name: string) {
  await acceptCookies(page);
  await page.goto('/auth/login');
  await page.getByLabel('E-Mail-Adresse').fill(user(name));
  await page.getByLabel('Passwort').fill(PASSWORD);
  await page.getByRole('button', { name: 'Anmelden' }).click();
  await page.waitForURL((url) => !url.pathname.endsWith('/auth/login'));
}

/** Staff must enrol a second factor in production mode; this performs it. */
export async function enrolTwoFactor(page: Page) {
  await expect(page).toHaveURL(/two-factor/);
  const secret = (await page.getByTestId('totp-secret').textContent())!.trim();
  const code = new TOTP({ secret: Secret.fromBase32(secret), algorithm: 'SHA1', digits: 6, period: 30 }).generate();
  await page.getByLabel('Code').fill(code);
  await page.getByRole('button', { name: 'Bestätigen' }).click();
  await page.getByRole('button', { name: 'Weiter zur Anwendung' }).click();
}

export async function pickAddress(page: Page, label: string, query: string) {
  await page.getByRole('combobox', { name: label }).fill(query);
  await page.getByRole('option').first().click();
}

const parts = (date: Date) => {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Berlin', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(date).map((x) => [x.type, x.value]));
  return { date: `${p.year}-${p.month}-${p.day}`, time: `${p.hour}:${p.minute}` };
};
export const inHours = (hours: number) => parts(new Date(Math.ceil((Date.now() + hours * 3600_000) / 900_000) * 900_000));

/** Walks the six-step flow from step 1 and returns after submitting. */
export async function completeBooking(page: Page, when: { date: string; time: string }, options: { guest?: { name: string; email: string } } = {}) {
  await pickAddress(page, 'Abholadresse', 'Bremen Haupt');
  await pickAddress(page, 'Zieladresse', 'Flughafen Bremen');
  await page.getByLabel('Abholdatum').fill(when.date);
  await page.getByLabel('Abholzeit').fill(when.time);
  await page.getByRole('button', { name: 'Preis berechnen' }).click();
  await expect(page.getByRole('heading', { name: 'Ihre Route' })).toBeVisible();
  await page.getByRole('button', { name: 'Weiter' }).click();
  await page.getByRole('radio', { name: /Business Class/ }).check({ force: true });
  await page.getByRole('button', { name: 'Weiter' }).click();
  await expect(page.getByRole('heading', { name: 'Zusatzleistungen' })).toBeVisible();
  await page.getByRole('button', { name: 'Weiter' }).click();
  await expect(page.getByRole('heading', { name: 'Ihre Daten' })).toBeVisible();
  if (options.guest) {
    await page.getByLabel('Name', { exact: true }).fill(options.guest.name);
    await page.getByLabel('E-Mail-Adresse').fill(options.guest.email);
  }
  await page.getByLabel('Telefonnummer').fill('+49 170 1234567');
  await page.getByRole('button', { name: 'Weiter' }).click();
  await page.getByRole('checkbox', { name: /Ich akzeptiere/ }).check();
  await page.getByRole('button', { name: /Zahlungspflichtig|Verbindlich|Angebot anfragen/ }).click();
}

/** The full operating day: guest books, dispatch assigns, driver drives, guest tracks. */
import { expect, test } from '@playwright/test';
import pg from 'pg';
import { E2E_ENV } from '../../playwright.config';
import { acceptCookies, completeBooking, enrolTwoFactor, inHours, signIn } from './helpers';

test('from booking to completed ride', async ({ browser }) => {
  const when = inHours(3);
  const guest = await (await browser.newContext()).newPage();
  await acceptCookies(guest);
  await guest.goto('/buchen');
  await completeBooking(guest, when, { guest: { name: 'Erika Mustermann', email: 'erika@example.com' } });
  await guest.waitForURL(/\/buchung\/GS-/);
  const reference = /GS-[A-Z0-9]{6}/.exec(guest.url())![0];
  const bookingUrl = guest.url();
  // No payment provider configured: the booking is stored, never shown as paid.
  await expect(guest.getByText('Online-Zahlung ist derzeit nicht eingerichtet')).toBeVisible();

  const admin = await (await browser.newContext()).newPage();
  await signIn(admin, 'admin');
  await enrolTwoFactor(admin);
  await expect(admin.getByRole('heading', { name: 'Dashboard' })).toBeVisible();

  // Finance records the payment (e.g. bank transfer) which confirms the ride.
  await admin.goto('/ops/bookings');
  await admin.getByRole('link', { name: reference }).click();
  await admin.getByLabel('Beleg / Notiz').fill('Überweisung Test');
  await admin.getByRole('button', { name: 'Zahlungseingang erfassen' }).click();
  await expect(admin.getByText('Bestätigt').first()).toBeVisible();

  await admin.goto(`/ops/dispatch?view=day&date=${when.date}`);
  await admin.getByRole('button', { name: new RegExp(reference) }).click();
  const dialog = admin.getByRole('dialog');
  await dialog.getByLabel('Fahrer').selectOption({ label: 'Test Fahrer' });
  await dialog.getByLabel('Fahrzeug').selectOption({ label: 'TEST-GS 101 · E-Klasse' });
  await expect(dialog.getByText('Konflikte')).toBeVisible();
  const acknowledge = dialog.getByRole('checkbox', { name: 'Warnungen zur Kenntnis genommen' });
  if (await acknowledge.isVisible()) await acknowledge.check();
  await dialog.getByRole('button', { name: 'Zuweisen' }).click();
  await expect(admin.getByRole('dialog')).toBeHidden();

  const driverContext = await browser.newContext({ viewport: { width: 412, height: 900 }, permissions: ['geolocation'], geolocation: { latitude: 53.09, longitude: 8.8 } });
  const driver = await driverContext.newPage();
  await signIn(driver, 'fahrer');
  await expect(driver).toHaveURL(/\/driver$/);
  await driver.getByRole('link', { name: new RegExp(reference) }).click();
  await driver.getByRole('button', { name: 'Fahrt annehmen' }).click();
  await driver.getByRole('button', { name: 'Losfahren' }).click();
  await driver.getByRole('button', { name: 'Standort übertragen' }).click();
  await expect(driver.getByText('Zuletzt gesendet')).toBeVisible();

  await guest.goto(bookingUrl);
  await guest.getByRole('link', { name: 'Live verfolgen' }).click();
  await expect(guest.getByRole('status').filter({ hasText: 'Auf dem Weg' })).toBeVisible();
  await expect(guest.getByText('TEST-GS 101')).toBeVisible();
  await expect(guest.getByText(/Position von/)).toBeVisible();
  // Only the first name of the driver is disclosed.
  await expect(guest.getByText('Fahrer', { exact: true })).toBeVisible();
  await expect(guest.locator('body')).not.toContainText('fahrer@test');

  await driver.getByRole('button', { name: 'Am Abholort angekommen' }).click();
  await driver.getByLabel('Kilometerstand bei Fahrtbeginn').fill('25010');
  await driver.getByRole('button', { name: 'Fahrgast aufgenommen' }).click();
  await driver.getByRole('button', { name: 'Fahrt beginnen' }).click();
  await driver.getByRole('button', { name: 'Ziel erreicht' }).click();
  await driver.getByLabel('Kilometerstand bei Fahrtende').fill('25018');
  const pad = driver.getByRole('img', { name: 'Unterschrift Fahrgast' });
  await pad.scrollIntoViewIfNeeded();
  const box = (await pad.boundingBox())!;
  await driver.mouse.move(box.x + 20, box.y + 30);
  await driver.mouse.down();
  await driver.mouse.move(box.x + 160, box.y + 60, { steps: 8 });
  await driver.mouse.up();
  await driver.getByLabel('Name der unterschreibenden Person').fill('E. Mustermann');
  await driver.getByRole('button', { name: 'Fahrt abschließen' }).click();
  await expect(driver.getByRole('status').filter({ hasText: 'Abgeschlossen' })).toBeVisible();

  const db = new pg.Client({ connectionString: E2E_ENV.DATABASE_URL });
  await db.connect();
  const { rows } = await db.query(
    `select b.status, r.odometer_start_km, r.odometer_end_km, r.signature_enc, (select count(*)::int from positions p where p.ride_id = r.id) as points
     from bookings b join rides r on r.booking_id = b.id where b.reference = $1`,
    [reference],
  );
  await db.end();
  expect(rows[0]).toMatchObject({ status: 'completed', odometer_start_km: 25010, odometer_end_km: 25018 });
  expect(rows[0].points).toBeGreaterThan(0);
  // The signature is stored encrypted, never as a readable image.
  expect(rows[0].signature_enc).not.toContain('data:image');
});

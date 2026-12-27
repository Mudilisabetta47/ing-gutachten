import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { acceptCookies } from './helpers';

const PAGES = ['/', '/en', '/leistungen', '/leistungen/flughafentransfer', '/fahrzeuge', '/standorte', '/chauffeurservice/bremen', '/flughafentransfer/hamburg-ham', '/geschaeftskunden', '/faq', '/kontakt', '/buchen', '/impressum', '/auth/login', '/auth/register-business'];

test.beforeEach(async ({ page }) => {
  await acceptCookies(page);
  // Animations finish instantly, so content is measured in its final state.
  await page.emulateMedia({ reducedMotion: 'reduce' });
});

for (const path of PAGES) {
  test(`${path} renders cleanly and passes accessibility checks`, async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
    const response = await page.goto(path, { waitUntil: 'networkidle' });
    expect(response!.status()).toBe(200);
    await expect(page.locator('h1')).toHaveCount(1);
    // axe's bundled Playwright types can lag behind the runner's.
    const results = await new AxeBuilder({ page: page as never }).withTags(['wcag2a', 'wcag2aa']).analyze();
    const serious = results.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
    expect(serious.map((v) => `${v.id}: ${v.nodes.slice(0, 3).map((n) => n.target.join(' ')).join(' | ')}`)).toEqual([]);
    expect(errors).toEqual([]);
  });
}

// Regression: a clipped element never intersects, so masked photographs stayed invisible.
for (const path of ['/', '/fleet', '/services/chauffeurservice']) {
  test(`masked photographs on ${path} are uncovered when scrolled to`, async ({ page }) => {
    await page.goto(path);
    // The scroll story keeps a second, hidden set of its pictures for small screens.
    const masks = page.locator('[data-mask]').filter({ visible: true });
    const count = await masks.count();
    expect(count).toBeGreaterThan(0);
    for (let i = 0; i < count; i++) {
      await masks.nth(i).locator('..').scrollIntoViewIfNeeded();
      await expect(masks.nth(i)).toHaveCSS('clip-path', /^(none|inset\(0%.*\))$/);
    }
  });
}

test('the scroll story hands over from act to act', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/');
  const scene = page.locator('[data-scene]');
  const last = scene.locator('[data-text]').last();
  await expect(last).toHaveCSS('opacity', '0');
  await scene.evaluate((el) => window.scrollTo(0, el.getBoundingClientRect().bottom + window.scrollY - window.innerHeight));
  await expect(last).toHaveCSS('opacity', '1');
  await expect(page.locator('html')).toHaveAttribute('data-immersive', 'true');
  await page.evaluate(() => window.scrollTo(0, 0));
  await expect(page.locator('html')).not.toHaveAttribute('data-immersive', 'true');
});

test('reduced motion and small screens get the story without pinning', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await expect(page.locator('[data-scene]')).toBeHidden();
  await expect(page.locator('[data-scene-stack] h2')).toHaveCount(4);
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.setViewportSize({ width: 390, height: 800 });
  await expect(page.locator('[data-scene]')).toBeHidden();
  await expect(page.locator('[data-scene-stack] h2').first()).toBeVisible();
});

test('SEO basics: canonical, alternates, structured data and sitemap', async ({ page, request }) => {
  await page.goto('/chauffeurservice/bremen');
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', /\/chauffeurservice\/bremen$/);
  await expect(page.locator('link[rel="alternate"][hreflang="en"]')).toHaveAttribute('href', /\/en\/chauffeur-service\/bremen$/);
  expect(await page.locator('script[type="application/ld+json"]').count()).toBeGreaterThan(0);
  const sitemap = await (await request.get('/sitemap.xml')).text();
  expect(sitemap).toContain('/en/airport-transfer/hamburg-ham');
});

test('language switch keeps the page', async ({ page }) => {
  await page.goto('/leistungen/flughafentransfer');
  await page.getByRole('group', { name: 'Sprache' }).getByRole('button', { name: 'English' }).click();
  await expect(page).toHaveURL(/\/en\/services\/airport-transfer$/);
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Airport');
});

test('the contact form stores the request', async ({ page }) => {
  await page.goto('/kontakt');
  await page.getByLabel('Name').fill('Test Person');
  await page.getByLabel('E-Mail-Adresse').fill('kontakt@example.com');
  await page.getByLabel('Betreff').fill('Anfrage');
  await page.getByLabel('Nachricht').fill('Bitte um ein Angebot.');
  await page.getByRole('button', { name: 'Senden' }).click();
  await expect(page.getByRole('status')).toContainText('eingegangen');
});

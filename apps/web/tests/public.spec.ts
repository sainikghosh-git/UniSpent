import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
test('public pages, responsive navigation, demo isolation, keyboard and offline', async ({
  page,
  context,
}) => {
  const errors: string[] = [],
    requests: string[] = [];
  await page.route('http://localhost:4000/api/v1/me', (route) =>
    route.fulfill({
      status: 401,
      json: { success: false },
      headers: {
        'access-control-allow-origin': new URL(page.url()).origin,
        'access-control-allow-credentials': 'true',
      },
    }),
  );
  page.on('pageerror', (e) => errors.push(e.name));
  page.on('request', (r) => {
    if (r.url().includes('/api/v1/')) requests.push(r.method() + ' ' + new URL(r.url()).pathname);
  });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await expect(page.locator('header .start')).toContainText('Get Started for Free');
  await expect(page.locator('.hero h1')).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  await page.keyboard.press('Tab');
  await expect(page.getByText('Skip to content')).toBeFocused();
  await page.keyboard.press('Tab');
  await page.locator('.brand').first().blur();
  for (const width of [320, 360, 375, 390, 414, 430, 768, 1024, 1280, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await expect
      .poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
      .toBe(true);
    if ([320, 390, 1440].includes(width)) await page.screenshot({ path: '../../tmp/home' + width + '.png' });
  }
  await page.getByRole('button', { name: 'Switch theme' }).click();
  await expect(page.locator('html')).toHaveClass(/dark/);
  await page.getByRole('button', { name: 'Switch theme' }).click();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole('button', { name: 'Menu' }).click();
  await page.getByRole('navigation').first().getByText('Demo').click();
  await page.waitForURL('**/demo');
  await page.getByLabel('Expense', { exact: true }).fill('Snack');
  await page.getByLabel('Amount').fill('20');
  await page.getByText('Add demo expense').click();
  await expect(page.getByText('₹318', { exact: true })).toBeVisible();
  await page.getByText('Reset demo').click();
  await expect(page.getByText('₹320', { exact: true })).toBeVisible();
  for (const p of [
    'features',
    'how-it-works',
    'about',
    'contact',
    'faq',
    'privacy',
    'terms',
    'login',
    'signup',
    'verify-email',
    'forgot-password',
    'reset-password',
    'session-expired',
  ]) {
    await page.goto('/' + p);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), p).toBe(true);
    if (p === 'login') await page.screenshot({ path: '../../tmp/login.png' });
  }
  expect(requests.filter((x) => x !== 'GET /api/v1/me')).toEqual([]);
  expect(errors).toEqual([]);
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => true));
  await context.setOffline(true);
  await page.goto('/app');
  await expect(page.getByText('You’re offline')).toBeVisible();
});
test('automated accessibility review', async ({ page }) => {
  const issues: string[] = [];
  await page.route('http://localhost:4000/api/v1/me', (route) =>
    route.fulfill({
      status: 401,
      json: { success: false },
      headers: {
        'access-control-allow-origin': new URL(page.url()).origin,
        'access-control-allow-credentials': 'true',
      },
    }),
  );
  for (const route of ['/', '/demo', '/login', '/signup', '/contact']) {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto(route, { waitUntil: 'networkidle' });
    await expect(page.locator('h1').first()).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    const result = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
      .analyze();
    for (const v of result.violations)
      issues.push(
        route +
          ' ' +
          v.id +
          ' ' +
          v.nodes
            .map((n) => n.target.join(' '))
            .slice(0, 3)
            .join(','),
      );
  }
  expect(issues).toEqual([]);
});

test('public examples are local, editable and internally consistent', async ({ page }) => {
  const writes: string[] = [];
  await page.route('http://localhost:4000/**', (route) => {
    if (route.request().method() !== 'GET') writes.push(route.request().method());
    return route.fulfill({
      status: 401,
      json: { success: false },
      headers: {
        'access-control-allow-origin': new URL(page.url()).origin,
        'access-control-allow-credentials': 'true',
      },
    });
  });
  await page.goto('/', { waitUntil: 'networkidle' });
  await page.getByRole('button', { name: 'Transfer', exact: true }).click();
  await expect(page.locator('#wallets .result')).toContainText('₹1,700');
  await expect(page.locator('#budget .result')).toContainText('₹245');
  await page.locator('#budget input').press('End');
  await expect(page.locator('#budget .result')).toContainText('₹800');
  await page.locator('#scan').getByText('Receipt', { exact: true }).click();
  await expect(page.locator('#scan input')).toHaveValue('86.50');
  await page.locator('#scan input').fill('89.75');
  await page.locator('#scan').getByText('Confirm example').click();
  await expect(page.locator('#scan')).toContainText('Nothing was saved');
  await page.locator('#entry').getByText('Confirm example').click();
  await expect(page.locator('#entry')).toContainText('No account records changed');
  await page.getByText('Week two', { exact: true }).click();
  await expect(page.locator('#insights')).toContainText('₹550');
  await page.locator('#split').getByText('Custom', { exact: true }).click();
  await expect(page.locator('#split')).toContainText('₹270');
  const missing = await page.evaluate(() =>
    Array.from(document.querySelectorAll<HTMLAnchorElement>('footer a,.tools a'))
      .filter((a) => a.hash && !document.getElementById(a.hash.slice(1)))
      .map((a) => a.hash),
  );
  expect(missing).toEqual([]);
  expect(writes).toEqual([]);
});

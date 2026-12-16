import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
test('public pages, responsive navigation, demo isolation, keyboard and offline', async ({
  page,
  context,
}) => {
  const errors: string[] = [],
    requests: string[] = [];
  page.on('pageerror', (e) => errors.push(e.name));
  page.on('request', (r) => {
    if (r.url().includes('/api/v1/')) requests.push(r.method());
  });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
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
  expect(requests).toEqual([]);
  expect(errors).toEqual([]);
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => true));
  await context.setOffline(true);
  await page.goto('/app');
  await expect(page.getByText('You’re offline')).toBeVisible();
});
test('automated accessibility review', async ({ page }) => {
  const issues: string[] = [];
  for (const route of ['/', '/demo', '/login', '/signup', '/contact']) {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto(route);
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

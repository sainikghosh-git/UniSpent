import { test, expect } from '@playwright/test';

test('session restoration uses verified /me across routes and tabs, fails closed on logout and revocation', async ({
  context,
  page,
}) => {
  let active = false;
  let restored = 0;
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.name));
  await context.route('http://localhost:4000/**', async (r) => {
    const path = new URL(r.request().url()).pathname;
    const headers = {
      'access-control-allow-origin': new URL(page.url()).origin,
      'access-control-allow-credentials': 'true',
    };
    if (path.endsWith('/login')) active = true;
    if (path.endsWith('/logout')) active = false;
    if (path.endsWith('/me')) {
      restored++;
      await new Promise((resolve) => setTimeout(resolve, 90));
      if (!active) return r.fulfill({ headers, status: 401, json: { success: false } });
    }
    if (path.endsWith('/dashboard/overview'))
      return r.fulfill({ headers, status: 503, json: { success: false } });
    const data = path.endsWith('/me')
      ? {
          id: 'example',
          displayName: 'Test Student',
          theme: 'LIGHT',
          onboardingComplete: true,
          timezone: 'Asia/Kolkata',
          suggestedCategories: [],
          notificationPreferences: {},
        }
      : path.includes('/auth/')
        ? {}
        : [];
    await r.fulfill({ headers, json: { success: true, data } });
  });
  await page.goto('/app/settings');
  await expect(page).toHaveURL(/session-expired$/);
  await expect(page.getByLabel('Display name')).toHaveCount(0);
  await page.goto('/login');
  await page.getByLabel('Email address').fill('fixture@example.invalid');
  await page.locator('input[type=password]').fill('test-only');
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page).toHaveURL(/\/app$/);
  await expect(page.getByText(/Hi, Test Student/)).toBeVisible();
  await page.goto('/');
  await page.getByRole('link', { name: 'Open Dashboard' }).first().click();
  await expect(page).toHaveURL(/\/app$/);
  const tab = await context.newPage();
  await tab.goto('/app/settings');
  const profile = tab.getByLabel('Display name');
  await expect(profile).toHaveValue('Test Student');
  await tab.reload();
  await expect(profile).toHaveValue('Test Student');
  for (const path of ['/login', '/signup', '/auth/callback']) {
    await page.goto(path);
    await expect(page).toHaveURL(/\/app$/);
    await expect(profile).toHaveValue('Test Student');
  }
  await page.goto('/app/settings');
  await page.locator('.rail').getByRole('button', { name: 'Sign out', exact: true }).click();
  await expect(page).toHaveURL(/login$/);
  await expect(tab).toHaveURL(/session-expired$/);
  active = true;
  await page.goto('/app/settings');
  await expect(page.getByLabel('Display name')).toBeVisible();
  active = false;
  await page.reload();
  await expect(page).toHaveURL(/session-expired$/);
  await expect(page.getByLabel('Display name')).toHaveCount(0);
  expect(restored).toBeLessThan(30);
  expect(errors).toEqual([]);
});

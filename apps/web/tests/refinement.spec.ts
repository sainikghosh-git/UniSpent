import { test, expect } from '@playwright/test';

test('one auth submission, server cooldown across refresh and no guessed delay', async ({ page }) => {
  let hits = 0;
  await page.route('http://localhost:4000/**', async (route) => {
    if (route.request().url().endsWith('/me'))
      return route.fulfill({
        status: 401,
        json: { success: false },
        headers: {
          'access-control-allow-origin': new URL(page.url()).origin,
          'access-control-allow-credentials': 'true',
        },
      });
    hits++;
    await route.fulfill({
      status: 429,
      json: { success: false, error: { code: 'RATE_LIMIT_EXCEEDED' } },
      headers: {
        'access-control-allow-origin': new URL(page.url()).origin,
        'access-control-allow-credentials': 'true',
        'access-control-expose-headers': 'Retry-After',
        ...(hits === 1 ? { 'Retry-After': '4' } : {}),
      },
    });
  });
  await page.goto('/login');
  const send = async () => {
    await page.getByLabel('Email address').fill('sample@example.invalid');
    await page.locator('input[type=password]').fill('fictional');
    await page.locator('form').evaluate((f) => {
      (f as HTMLFormElement).requestSubmit();
      (f as HTMLFormElement).requestSubmit();
    });
  };
  await send();
  await expect(page.locator('.issue[role=alert]')).toContainText('Too many attempts');
  const submit = page.getByRole('button', { name: 'Sign in', exact: true });
  await expect(submit).toBeDisabled();
  await page.reload();
  await expect(page.locator('.issue[role=alert]')).toContainText('Try again in');
  await expect(submit).toBeEnabled({ timeout: 6500 });
  expect(hits).toBe(1);
  await send();
  await expect(page.locator('.issue[role=alert]')).toContainText('temporarily unavailable');
  await expect(page.locator('.issue[role=alert]')).not.toContainText('Try again in');
  expect(hits).toBe(2);
});
test('resend starts only after acceptance, preserves verification access', async ({ page }) => {
  let hits = 0;
  await page.route('http://localhost:4000/**', async (route) => {
    hits++;
    await route.fulfill({
      status: 202,
      json: { success: true, data: { status: 'ACCEPTED' } },
      headers: {
        'access-control-allow-origin': new URL(page.url()).origin,
        'access-control-allow-credentials': 'true',
      },
    });
  });
  await page.goto('/verify-email');
  await page.getByLabel('Email address').fill('sample@example.invalid');
  const resend = page.getByRole('button', { name: /Resend code/ });
  await resend.click();
  await expect(page.getByRole('status')).toContainText('eligible');
  await page.reload();
  await expect(resend).toBeDisabled();
  await expect(page.getByRole('button', { name: 'Verify email' })).toBeEnabled();
  expect(hits).toBe(1);
});
test('product scroll, navigation and reduced motion', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.name));
  await page.goto('/', { waitUntil: 'networkidle' });
  const demo = page.locator('.story>div');
  const sample = async (y: number) => {
    await demo.evaluate(
      (e, y) => window.scrollBy({ top: e.getBoundingClientRect().top - y, behavior: 'instant' }),
      y,
    );
    await page.waitForTimeout(180);
    return demo.evaluate((e) => getComputedStyle(e).transform);
  };
  const start = await sample(620);
  expect(await sample(180)).not.toBe(start);
  const link = page.locator('.links a[href="/features"]');
  await link.hover();
  await expect
    .poll(() => link.evaluate((e) => getComputedStyle(e, '::after').transform))
    .toContain('matrix(1,');
  await link.click();
  await expect(page).toHaveURL(/features$/);
  await page.goBack();
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.reload({ waitUntil: 'networkidle' });
  expect(await sample(620)).toBe(await sample(180));
  expect(errors).toEqual([]);
});

test('preference navigation, opt-in tones and invalidating stale report previews', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 820 });
  await page.addInitScript(() => {
    const original = AudioContext.prototype.createOscillator;
    AudioContext.prototype.createOscillator = function () {
      document.body.dataset.tones = String(Number(document.body.dataset.tones || 0) + 1);
      return original.call(this);
    };
  });
  await page.route('http://localhost:4000/**', async (route) => {
    const endpoint = new URL(route.request().url()).pathname.split('/').at(-1);
    const data =
      endpoint === 'me'
        ? {
            id: 'test',
            displayName: 'Fixture',
            theme: 'LIGHT',
            timezone: 'Asia/Kolkata',
            onboardingComplete: true,
            notificationPreferences: {},
            suggestedCategories: [],
          }
        : endpoint === 'trends'
          ? { incomePaise: '200000', expensePaise: '1234', refundPaise: '0', categories: [] }
          : [];
    await route.fulfill({
      json: { success: true, data },
      headers: {
        'access-control-allow-origin': new URL(page.url()).origin,
        'access-control-allow-credentials': 'true',
      },
    });
  });
  await page.goto('/app/settings');
  await expect(page.getByRole('button', { name: 'Install UniSpent', exact: true })).toBeVisible();
  const pick = page.getByRole('combobox', { name: 'Settings section', exact: true });
  await pick.selectOption('appearance');
  const sound = page.getByLabel('Interaction sounds');
  const tones = () => page.evaluate(() => Number(document.body.dataset.tones || 0));
  const menu = page.getByRole('button', { name: 'More', exact: true });
  const tap = async () => {
    await menu.click();
    await page.keyboard.press('Escape');
  };
  await tap();
  expect(await tones()).toBe(0);
  await sound.check();
  await tap();
  expect(await tones()).toBe(1);
  await sound.uncheck();
  await tap();
  expect(await tones()).toBe(1);
  await page.goBack();
  await expect(pick).toHaveValue('profile');
  await page.goto('/app/reports');
  await page.getByText('Preview report').click();
  await expect(page.getByText('₹12.34')).toBeVisible();
  await page.getByLabel('File format').selectOption('CSV');
  await expect(page.getByText('Prepare download')).toHaveCount(0);
  await page.getByRole('button', { name: /Daily summary/ }).click();
  await page.getByText('Preview report').click();
  await expect(page.getByText('Daily summary · CSV')).toBeVisible();
});

test('Google button has a local decorative mark on both auth forms', async ({ page }) => {
  await page.route('**/api/v1/me', route => route.fulfill({ status: 401, json: { success: false },
    headers: { 'access-control-allow-origin': 'http://localhost:3000', 'access-control-allow-credentials': 'true' } }));
  for (const [width, dark] of [[320, true], [1280, false]] as const) {
    await page.setViewportSize({ width, height: 850 });
    for (const path of ['/login', '/signup']) {
      await page.goto(path);
      const button = page.getByRole('button', { name: 'Continue with Google', exact: true });
      await expect(button).toBeEnabled();
      await page.evaluate(value => document.documentElement.classList.toggle('dark', value), dark);
      const icon = button.locator('img[src="/google-g.svg"]');
      await expect(icon).toHaveAttribute('alt', '');
      await icon.evaluate((img: HTMLImageElement) => img.decode());
      const b = (await button.boundingBox())!, i = (await icon.boundingBox())!;
      expect(i.width).toBe(20);
      expect(i.height).toBe(20);
      expect(Math.abs(i.y+10-b.y-b.height/2)).toBeLessThan(1);
      expect(b.x+b.width).toBeLessThanOrEqual(width);
    }
  }
});

test('Install UniSpent uses the browser offer and hides after installation', async ({ page }) => {
  await page.goto('/');
  const install = page.getByRole('button', { name: 'Install UniSpent', exact: true });
  await expect(install).toBeVisible();
  await page.evaluate(() => {
    const event = Object.assign(new Event('beforeinstallprompt', { cancelable: true }), {
      prompt: async () => {
        document.body.dataset.prompted = 'yes';
        return { outcome: 'dismissed' };
      },
    });
    window.dispatchEvent(event);
  });
  await expect(install).not.toHaveAttribute('aria-expanded');
  await install.click();
  await expect(page.locator('body')).toHaveAttribute('data-prompted', 'yes');
  await page.evaluate(() => window.dispatchEvent(new Event('appinstalled')));
  await expect(install).toHaveCount(0);
});

test('Install UniSpent shows iOS steps and hides in standalone mode', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 810 });
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'userAgent', { value: 'iPhone' });
    Object.defineProperty(navigator, 'standalone', { value: location.hash === '#installed' });
  });
  await page.goto('/');
  const install = page.getByRole('button', { name: 'Install UniSpent', exact: true });
  await page.getByRole('button', { name: 'Menu', exact: true }).click();
  await expect(page.locator('.top nav .installAction button')).toBeVisible();
  await install.click();
  await expect(page.locator('.top nav').getByText('In Safari, tap Share', { exact: false })).toBeVisible();
  await page.goto('/#installed');
  await page.reload();
  await page.getByRole('button', { name: 'Menu', exact: true }).click();
  await expect(install).toHaveCount(0);
});

test('signup handles an unavailable session check without submitting credentials', async ({ page }) => {
  await page.route('**/api/v1/me', route => route.fulfill({
    status: 502, body: 'Bad Gateway',
    headers: { 'access-control-allow-origin': 'http://localhost:3000', 'access-control-allow-credentials': 'true' },
  }));
  await page.goto('/signup');
  await expect(page.locator('.issue[role=alert]')).toContainText('couldn’t check your session');
  await expect(page.locator('input[type=password]')).toHaveCount(0);
});

test('tester signup requires verification and sends no password to the next page', async ({ page }) => {
  const headers = { 'access-control-allow-origin': 'http://localhost:3000', 'access-control-allow-credentials': 'true' };
  await page.route('**/api/v1/me', route => route.fulfill({ status: 401, json: { success: false }, headers }));
  await page.route('**/api/v1/auth/register', route => route.fulfill({
    status: 202, json: { success: true, data: { status: 'ACCEPTED' } }, headers,
  }));
  await page.goto('/signup');
  await page.locator('input[name=name]').fill('Test Student');
  await page.locator('input[name=email]').fill('tester@example.invalid');
  await page.locator('input[type=password]').fill(crypto.randomUUID());
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page).toHaveURL('http://localhost:3000/verify-email');
  await expect(page.locator('input[name=otp]')).toBeVisible();
  await expect(page.locator('input[type=password]')).toHaveCount(0);
});

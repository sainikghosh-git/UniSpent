import { it, vi, expect } from 'vitest';
import { readFile } from 'node:fs/promises';
import { once } from 'node:events';
import { randomUUID } from 'node:crypto';
import type { AddressInfo } from 'node:net';

// Opt-in only. Neither the issuer nor this listener exists in the application build.
it.skipIf(process.env.TEST_WEB_DB !== '1')(
  'synthetic web session against development Postgres',
  async () => {
    const u = new URL(process.env.DATABASE_URL!);
    if (
      u.hostname !== 'ep-royal-forest-bixbnngq-pooler.c-5.ap-southeast-1.aws.neon.tech' ||
      u.username !== 'unispent_api' ||
      u.pathname !== '/neondb' ||
      u.searchParams.get('sslmode') !== 'verify-full' ||
      process.env.AI_ENABLED === 'true'
    )
      throw Error('Development only');
    const { chromium } = await import('playwright');
    const issuer = 'https://web-fixture.invalid',
      subject = randomUUID(),
      nonce = randomUUID();
    const web = process.env.TEST_WEB_ALT_PORT === '1' ? 'http://localhost:3088' : 'http://localhost:3000';
    process.env.ALLOWED_ORIGINS = web;
    process.env.LOG_LEVEL = 'fatal';
    process.env.RATE_LIMIT_WRITE_PER_MINUTE = '30';
    vi.doMock('../src/modules/identity/provider', () => ({
      sessionName: 'fixture',
      identify: async (req: { headers: Record<string, string> }) => {
        if (req.headers['x-test-session'] !== nonce) throw Error('Fixture unavailable');
        return { issuer, subject, email: subject + '@example.invalid', displayName: 'Test Student' };
      },
    }));
    const db = (await import('../src/config/prisma')).prisma;
    const server = (await import('../src/app')).createApp().listen(0, '127.0.0.1');
    await once(server, 'listening');
    const api = 'http://127.0.0.1:' + (server.address() as AddressInfo).port;
    const browser = await chromium.launch({ channel: 'chrome' });
    const ctx = await browser.newContext({
      serviceWorkers: 'block',
      reducedMotion: 'reduce',
      viewport: { width: 1280, height: 960 },
    });
    const page = await ctx.newPage();
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.name));
    await page.route('http://localhost:4000/api/v1/**', async (route) => {
      const req = route.request();
      const url = new URL(req.url());
      const res = await route
        .fetch({
          url: api + url.pathname + url.search,
          headers: { ...req.headers(), Origin: web, 'x-test-session': nonce },
          maxRedirects: 0,
        })
        .catch(() => {
          throw Error('Local fixture request failed');
        });
      if (!res.ok() && !(res.status() === 409 && (await res.json()).error?.code === 'INSUFFICIENT_FUNDS'))
        errors.push(
          req.method() +
            ' ' +
            url.pathname.split('/')[3] +
            ' ' +
            res.status() +
            ' ' +
            (await res.json()).error?.code,
        );
      await route.fulfill({ response: res });
    });
    page.setDefaultTimeout(22000);
    const button = (name: string) => page.getByRole('button', { name, exact: true }).click();
    const go = async (path: string) => {
      await page.goto(web + path);
      await page.locator('#main').waitFor();
    };
    const wait = (s: string) => page.getByText(s, { exact: true }).first().waitFor();
    const field = (name: string) => page.locator('body [name="' + name + '"]').first();
    const next = () => button('Continue');
    try {
      await go('/onboarding');
      await field('displayName').fill('Test Student');
      await next();
      await field('lifestyle').selectOption('PG');
      await next();
      await field('expectedPaise').fill('6000');
      await next();
      await field('0-name').fill('Cash');
      await field('0-openingBalancePaise').fill('3500');
      await button('Add wallet');
      await field('1-name').fill('Bank');
      await field('1-kind').selectOption('BANK');
      await next();
      await button('Finish setup');
      await wait('Safe to spend today');
      await wait('₹3,500');
      console.info('setup passed');
      for (const kind of ['EXPENSE', 'INCOME']) {
        await go('/app/add');
        await button(kind === 'EXPENSE' ? 'Expense' : 'Income');
        await field('walletId').selectOption({ label: 'Cash' });
        if (kind === 'EXPENSE') {
          for (const width of [320, 360, 375, 390, 414, 430, 768, 1280]) {
            await page.setViewportSize({ width, height: 850 });
            expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
            if ([390, 1280].includes(width))
              await page.screenshot({ path: 'tmp/entry' + width + '.png', fullPage: true });
          }
          await field('amountPaise').fill('5000');
          await button('Save transaction');
          await wait('Not enough available balance');
          await page.screenshot({ path: 'tmp/funds.png' });
          await button('Review wallet and amount');
        }
        await field('amountPaise').fill(kind === 'EXPENSE' ? '12.34' : '2000');
        await field('description').fill(kind === 'EXPENSE' ? 'Canteen' : 'Allowance');
        if (kind === 'INCOME') await field('isAllowance').check();
        await button('Save transaction');
        await page.waitForURL('**/app/transactions');
        await wait(kind === 'EXPENSE' ? '₹12.34' : '₹2,000');
      }
      const filtered = await page.evaluate(async () => {
        const get = async (path: string) =>
          (await (await fetch('http://localhost:4000/api/v1/' + path, { credentials: 'include' })).json())
            .data;
        return [
          (await get('transactions?paymentMethod=CARD')).length,
          (await get('transactions?paymentMethod=OTHER')).length,
          (await get('notifications?state=READ')).length,
        ];
      });
      expect(filtered).toEqual([0, 2, 0]);
      console.info('activity passed');
      await go('/app/budgets');
      await button('Set budget');
      await field('limitPaise').fill('2200');
      await page.locator('dialog[open]').getByRole('button', { name: 'Save', exact: true }).click();
      await wait('Saved');
      await go('/app/savings');
      await button('New goal');
      await field('label').fill('Trip');
      await field('targetPaise').fill('500');
      await page.locator('dialog[open]').getByRole('button', { name: 'Save', exact: true }).click();
      await wait('Saved');
      await page.keyboard.press('Escape');
      await button('Reserve');
      await field('walletId').selectOption({ label: 'Cash' });
      await field('amountPaise').fill('10');
      await page.locator('dialog[open] form button').click();
      await wait('Saved');
      await go('/app');
      await wait('Shared expenses');
      await page.waitForLoadState('networkidle');
      expect(await page.locator('.plot').count()).toBe(10);
      await wait('₹5,487.66');
      await wait('₹10');
      console.info('planning passed');
      const { default: AxeBuilder } = await import('@axe-core/playwright');
      const accessibility = async () => {
        const a = await new AxeBuilder({ page })
          .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
          .analyze();
        for (const v of a.violations)
          errors.push(
            'axe ' +
              v.id +
              ' ' +
              v.nodes
                .slice(0, 3)
                .map((n) => n.target.join(''))
                .join(','),
          );
      };
      await accessibility();
      await page.screenshot({ path: 'tmp/dashboard.png', fullPage: true });
      for (const width of [320, 360, 375, 390, 414, 430, 768, 1024, 1280, 1440]) {
        await page.setViewportSize({ width, height: 900 });
        if (width === 390) await page.screenshot({ path: 'tmp/dashboard-mobile.png' });
        expect(
          await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
          String(width),
        ).toBe(true);
      }
      await button('Hide amounts');
      await wait('Amounts hidden in privacy mode');
      await button('Show amounts');
      await wait('₹5,487.66');
      await page.setViewportSize({ width: 390, height: 844 });
      await button('More');
      await page.getByRole('link', { name: 'Settings', exact: true }).click();
      await accessibility();
      await page.getByRole('combobox', { name: 'Settings section', exact: true }).selectOption('appearance');
      await page.getByLabel('Interaction sounds').check();
      expect(await page.evaluate(() => localStorage.getItem('sounds'))).toBe('yes');
      await field('theme').selectOption('DARK');
      await button('Save preferences');
      await page.locator('html.dark').waitFor({ state: 'attached' });
      console.info('preferences passed');
      for (const [path, title] of [
        ['/app/wallets', 'Add wallet'],
        ['/app/analytics', 'Shared expenses'],
        ['/app/friends', 'Add guest'],
        ['/app/recurring', 'Add recurring'],
        ['/app/notifications', 'Mark all as read'],
        ['/app/splits', 'New group'],
        ['/app/help', 'Feedback & support'],
        ['/app/reports', 'Preview report'],
      ]) {
        await go(path);
        await wait(title);
        if (path === '/app/help') await page.screenshot({ path: 'tmp/help.png', fullPage: true });
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), path).toBe(
          true,
        );
      }
      await accessibility();
      for (const format of ['PDF', 'CSV']) {
        await field('format').selectOption(format);
        await button('Preview report');
        await page.getByLabel('I understand the file').check();
        await button('Prepare download');
        const download = page.waitForEvent('download');
        await button('Download ' + format);
        const file = await download;
        expect(file.suggestedFilename()).toBe('unispent.' + format.toLowerCase());
        const content = await readFile(await file.path(), 'utf8');
        if (format === 'PDF') {
          expect(content.startsWith('%PDF-')).toBe(true);
          expect(content).toContain('Net expenses 12.34');
          expect(content).toContain('Income 2000.00');
        } else {
          expect(content).toContain('"EXPENSE","12.34"');
          expect(content).toContain('"INCOME","2000.00"');
          expect(content).toContain('"Canteen"');
        }
      }
      await go('/app/add');
      await button('Smart Entry');
      await field('text').fill('chai 30');
      await button('Prepare review');
      await wait('Review before saving');
      await page.locator('select[name$=walletId]').selectOption({ label: 'Cash' });
      await button('Confirm 1 entries');
      await page.waitForURL('**/app/transactions');
      await wait('₹30');
      console.info('draft and reports passed');
      await go('/app/wallets');
      await button('Transfer');
      await field('fromWalletId').selectOption({ label: 'Cash' });
      await field('toWalletId').selectOption({ label: 'Bank' });
      await field('amountPaise').fill('125');
      await button('Record transfer');
      await wait('Saved');
      await page.keyboard.press('Escape');
      await wait('₹125');
      await go('/app/transactions');
      await page
        .locator('.line')
        .filter({ has: page.getByText('Canteen', { exact: true }) })
        .getByRole('button', { name: 'Details', exact: true })
        .click();
      await page.getByText('Record a refund').click();
      const refund = page.locator('dialog[open] details').filter({ hasText: 'Record a refund' });
      await refund.locator('[name=amountPaise]').fill('2.34');
      await refund.locator('[name=walletId]').selectOption({ label: 'Cash' });
      await button('Record refund');
      await wait('Saved');
      await page.keyboard.press('Escape');
      await wait('₹2.34');
      await go('/app/add');
      await button('Smart Scan');
      await page.screenshot({ path: 'tmp/scan.png', fullPage: true });
      const bytes = await page.evaluate(() => {
        const c = document.createElement('canvas');
        c.width = 540;
        c.height = 156;
        const g = c.getContext('2d')!;
        g.fillStyle = 'white';
        g.fillRect(0, 0, 540, 156);
        g.fillStyle = 'black';
        g.font = 'bold 54px Arial';
        g.fillText('Canteen 45', 50, 98);
        return c.toDataURL().split(',')[1];
      });
      await page
        .locator('input[multiple]')
        .setInputFiles({ name: 'sample.png', mimeType: 'image/png', buffer: Buffer.from(bytes, 'base64') });
      await field('text0').waitFor();
      expect(await field('text0').inputValue()).toContain('45');
      await button('Prepare review');
      await wait('Review before saving');
      await page.locator('select[name$=walletId]').selectOption({ label: 'Cash' });
      await page.locator('input[name$=amountPaise]').fill('45');
      await page.getByLabel('I verified the amount').check();
      await button('Confirm 1 entries');
      await page.waitForURL('**/app/transactions');
      await wait('₹45');
      console.info('transfer, refund, scan passed');
      await go('/app');
      await wait('Shared expenses');
      await page.waitForLoadState('networkidle');
      await accessibility();
      await go('/app/friends');
      await button('Add guest');
      await field('displayName').fill('Guest Fixture');
      await button('Save');
      await wait('Saved');
      await page.keyboard.press('Escape');
      await go('/app/splits');
      await button('New group');
      await field('label').fill('Campus');
      await button('Save');
      await wait('Saved');
      await page.keyboard.press('Escape');
      await button('Add contact');
      page.once('dialog', (dialog) => void dialog.accept());
      await Promise.all([
        page.waitForResponse((r) => r.url().endsWith('/members') && r.request().method() === 'POST'),
        button('Guest Fixture · Guest'),
      ]);
      await page.keyboard.press('Escape');
      await button('New bill');
      await field('description').fill('Shared lunch');
      await field('walletId').selectOption({ label: 'Cash' });
      await field('amountPaise').fill('110.50');
      await button('Preview shares');
      await wait('Check every share');
      await wait('₹55.25');
      await button('Record this bill');
      await page.getByText('Shared lunch · ₹110.50 · ACTIVE').waitFor();
      expect(errors).toEqual([]);
    } finally {
      console.info('browser errors', errors);
      await page.unrouteAll({ behavior: 'wait' });
      await browser.close();
      server.close();
      await db.profile.updateMany({ where: { issuer, subject }, data: { status: 'DISABLED' } });
      await db.$disconnect();
    }
  },
  280000,
);

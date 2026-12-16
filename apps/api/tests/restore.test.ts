import { it, expect, vi } from 'vitest';
import { generateKeyPair, SignJWT } from 'jose';
import { randomUUID } from 'node:crypto';
import { spawn, type ChildProcess } from 'node:child_process';
import { once } from 'node:events';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import type { AddressInfo } from 'node:net';
import type { Server } from 'node:http';
import type { BrowserContext, Page } from 'playwright';

it.skipIf(process.env.TEST_RESTORE !== '1')(
  'persistent Chrome, two synthetic identities, real API, ledger and private storage',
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
    const root = fileURLToPath(new URL('../../../', import.meta.url));
    const web = 'http://localhost:3088',
      issuer = 'https://restore-fixture.neon.tech',
      sid = '__Secure-neon-auth.session_token';
    const ids = [randomUUID(), randomUUID()],
      password = randomUUID(),
      email = (i: number) => ids[i] + '@example.invalid';
    const keys = await generateKeyPair('EdDSA'),
      sessions = new Map<string, number>(),
      realFetch = globalThis.fetch;
    Object.assign(process.env, {
      ALLOWED_ORIGINS: web,
      LOG_LEVEL: 'fatal',
      NEON_AUTH_ISSUER: issuer,
      NEON_AUTH_AUDIENCE: issuer,
      NEON_AUTH_JWKS_URI: issuer + '/neondb/auth/.well-known/jwks.json',
    });
    vi.doMock('jose', async () => ({
      ...(await vi.importActual<typeof import('jose')>('jose')),
      createRemoteJWKSet: () => async () => keys.publicKey,
    }));
    // The managed identity provider alone is synthetic. Browser cookies, verification,
    // application requests, database writes and object storage use their real paths.
    vi.stubGlobal('fetch', async (url: string, init: RequestInit) => {
      if (!url.startsWith(issuer + '/neondb/auth/')) return realFetch(url, init);
      const path = url.split('/auth/')[1],
        body = JSON.parse(String(init.body || '{}'));
      if (path === 'sign-in/email' && body.password === password) {
        const index = ids.findIndex((_, i) => body.email === email(i));
        if (index >= 0) {
          const key = randomUUID();
          sessions.set(key, index);
          return Response.json(
            {},
            { headers: { 'set-cookie': sid + '=' + key + '; Secure; HttpOnly; Path=/; Max-Age=3600' } },
          );
        }
      }
      const key = new Headers(init.headers).get('cookie')?.split('=')[1] || '',
        i = sessions.get(key);
      if (i === undefined) return new Response(null, { status: 401 });
      if (path === 'sign-out') {
        sessions.delete(key);
        return Response.json({});
      }
      if (path !== 'get-session?disableCookieCache=true') throw Error('Unexpected provider call');
      const user = { id: ids[i], email: email(i), emailVerified: true };
      const jwt = await new SignJWT({ ...user, sub: ids[i], iss: issuer, aud: issuer })
        .setIssuedAt()
        .setExpirationTime('5m')
        .setProtectedHeader({ alg: 'EdDSA' })
        .sign(keys.privateKey);
      return Response.json(
        { user, session: { userId: user.id, expiresAt: new Date(Date.now() + 3600000) } },
        { headers: { 'set-auth-jwt': jwt } },
      );
    });
    const db = (await import('../src/config/prisma')).prisma;
    const { createApp } = await import('../src/app');
    const dir = await mkdtemp(tmpdir() + '/unispent-restore-');
    let next: ChildProcess, server: Server, api: string, ctx: BrowserContext, page: Page;
    async function start() {
      server = createApp().listen(0, 'localhost');
      await once(server, 'listening');
      api = 'http://localhost:' + (server.address() as AddressInfo).port;
      next = spawn(
        process.execPath,
        [root + 'node_modules/next/dist/bin/next', 'start', '-H', 'localhost', '-p', '3088'],
        {
          cwd: root + 'apps/web',
          env: { PATH: process.env.PATH, NODE_ENV: 'production', NEXT_TELEMETRY_DISABLED: '1' },
          stdio: 'ignore',
        },
      );
      for (let n = 0; n < 80; n++) {
        if (next.exitCode !== null) throw Error('Cannot start isolated web server');
        if ((await realFetch(web).catch(() => null))?.ok) return;
        await new Promise((r) => setTimeout(r, 250));
      }
      throw Error('Web start timeout');
    }
    async function stop() {
      if (next && next.exitCode === null) {
        next.kill('SIGTERM');
        await once(next, 'exit');
      }
      if (server?.listening) {
        server.close();
        server.closeAllConnections();
        await once(server, 'close');
      }
      await db.$disconnect();
    }
    async function launch() {
      ctx = await chromium.launchPersistentContext(dir, {
        channel: 'chrome',
        headless: true,
        viewport: { width: 1280, height: 960 },
        reducedMotion: 'reduce',
        serviceWorkers: 'block',
      });
      ctx.setDefaultTimeout(18000);
      await ctx.route('http://localhost:4000/api/v1/**', (route) =>
        route.continue({ url: route.request().url().replace('http://localhost:4000', api) }),
      );
      page = ctx.pages()[0] || (await ctx.newPage());
      page.on('response', (r) => {
        if (r.status() >= 400) console.info('HTTP', new URL(r.url()).pathname.split('/')[3], r.status());
      });
    }
    const go = (url: string) => page.goto(web + url);
    const field = (name: string) => page.locator('body [name="' + name + '"]').first();
    const btn = (name: string) => page.getByRole('button', { name, exact: true }).first().click();
    const wait = (text: string, p = page) => p.getByText(text, { exact: true }).first().waitFor();
    const get = (path: string) =>
      page.evaluate(async (path) => {
        const r = await fetch('http://localhost:4000/api/v1/' + path, { credentials: 'include' });
        return { status: r.status, data: r.ok ? (await r.json()).data : null };
      }, path);
    async function login(i: number) {
      await go('/login');
      await field('email').fill(email(i));
      await field('password').fill(password);
      await btn('Sign in');
      await page.waitForURL(/\/(app|onboarding)$/);
    }
    async function logout() {
      await btn('Sign out');
      await page.waitForURL('**/login');
      expect((await get('wallets')).status).toBe(401);
    }
    async function setup(i: number) {
      await field('displayName').fill('Student ' + i);
      await btn('Continue');
      await field('lifestyle').selectOption('PG');
      await btn('Continue');
      await field('expectedPaise').fill('6000');
      await btn('Continue');
      await field('0-name').waitFor();
      await page.reload();
      await field('0-name').fill(i ? 'Second account' : 'Test cash');
      await field('0-openingBalancePaise').fill(i ? '300' : '5000');
      await btn('Continue');
      await wait('Your preferences');
      await page.reload();
      await btn('Finish setup');
      await wait(i ? '₹300' : '₹5,000');
    }
    const save = async () => {
      await page.locator('dialog[open]').getByRole('button', { name: 'Save', exact: true }).click();
      await wait('Saved');
      await page.keyboard.press('Escape');
    };
    async function dashboard(p = page) {
      await wait('₹4,750', p);
      await wait('₹500', p);
      await p.locator('.plot').nth(9).waitFor({ state: 'attached' });
      expect(await p.locator('.plot').count()).toBe(10);
    }
    const image = async () => {
      await go('/app/savings');
      await page.locator('.wishImage').first().waitFor();
      await page
        .locator('.wishImage')
        .first()
        .evaluate((img: HTMLImageElement) => img.decode());
    };
    try {
      await start();
      await launch();
      await login(0);
      await setup(0);
      const owner = (await get('me')).data.id;
      expect((await get('me')).data.setupDraft).toBeUndefined();
      console.info('PASS cookie login, resume cycle + wallet, setup');
      await go('/app/add');
      await btn('Expense');
      await field('walletId').selectOption({ label: 'Test cash' });
      await field('amountPaise').fill('250');
      await field('description').fill('Canteen');
      await btn('Save transaction');
      await page.waitForURL('**/app/transactions');
      await wait('₹250');
      await go('/app/wallets');
      await wait('₹4,750');
      await go('/app/budgets');
      await btn('Set budget');
      await field('limitPaise').fill('1800');
      await save();
      console.info('PASS expense, wallet and budget');
      await go('/app/savings');
      await btn('New goal');
      await field('label').fill('Headphones');
      await field('targetPaise').fill('2000');
      await field('priority').selectOption('HIGH');
      await field('shoppingUrl').fill('https://example.invalid/item');
      await page.locator('dialog[open] input[type=file]').setInputFiles(root + 'apps/web/public/phone.webp');
      await wait('Suggest price');
      await save();
      await btn('Reserve');
      await field('walletId').selectOption({ label: 'Test cash' });
      await field('amountPaise').fill('500');
      await page.locator('dialog[open] form button').click();
      await wait('Saved');
      await go('/app');
      await dashboard();
      const tx = await db.transaction.findFirstOrThrow({ where: { ownerId: owner, amountPaise: 25000n } });
      const goal = await db.savingsGoal.findFirstOrThrow({ where: { ownerId: owner, priority: 'HIGH' } });
      expect(!!goal.imageId).toBe(true);
      const verify = async () => {
        const p = await db.profile.findUniqueOrThrow({
          where: { subject: ids[0] },
          include: { wallets: true, preferences: true },
        });
        expect(p.id === owner && !!p.onboardingCompletedAt && p.preferences?.lifestyle === 'PG').toBe(true);
        expect(p.wallets.length).toBe(1);
        const postings = await db.ledgerPosting.findMany({ where: { ownerId: owner } });
        expect(postings.length).toBeGreaterThanOrEqual(4);
        expect(postings.reduce((a, x) => a + x.signedPaise, 0n)).toBe(0n);
        expect(
          postings
            .filter((x) => x.accountId === p.wallets[0]!.accountId)
            .reduce((a, x) => a + x.signedPaise, 0n),
        ).toBe(475000n);
        expect(
          await db.savingsContribution.count({
            where: { ownerId: owner, goalId: goal.id, amountPaise: 50000n },
          }),
        ).toBe(1);
        expect(await db.budget.count({ where: { ownerId: owner } })).toBe(1);
        const d = (await get('dashboard/overview')).data;
        expect([
          d.balancePaise,
          d.reservedPaise,
          d.safeToSpend.availablePaise,
          d.budgets.length,
          d.savings[0].reservedPaise,
          d.expensePaise,
        ]).toEqual(['475000', '50000', '425000', 1, '50000', '25000']);
      };
      await verify();
      console.info('PASS actual journals, reserve, wishlist, budget, dashboard');
      await page.reload();
      await dashboard();
      await go('/');
      await page.getByRole('link', { name: 'Open Dashboard', exact: true }).first().click();
      await dashboard();
      const tab = await ctx.newPage();
      await tab.goto(web + '/app');
      await dashboard(tab);
      await tab.close();
      await ctx.close();
      await launch();
      await go('/app');
      await dashboard();
      await image();
      console.info('PASS refresh, home, tab, persistent browser restart and private photo');
      await db.notification.createMany({
        data: (
          [
            ['BUDGET_THRESHOLD', 1],
            ['BILL_DUE', 3],
            ['GROUP_UPDATE', 4],
          ] as const
        ).map(([type, age]) => ({
          ownerId: owner,
          type,
          payload: {},
          dedupeKey: randomUUID(),
          createdAt: new Date(Date.now() - age * 86400000),
        })),
      });
      await go('/app/notifications');
      await wait('5 unread');
      await wait('Yesterday');
      await wait('Earlier');
      const shot = async (name: string) => page.screenshot({ path: root + 'tmp/' + name + '.png' });
      await shot('centre');
      await btn('Mark as read');
      await wait('4 unread');
      await page.reload();
      await wait('4 unread');
      await btn('Unread');
      expect(await page.locator('.noticeLine').count()).toBe(4);
      await page.getByLabel('Notification category').selectOption('Budgets');
      expect(await page.locator('.noticeLine').count()).toBe(1);
      await page.getByRole('link', { name: 'Review budget' }).click();
      await wait('Set budget');
      await page.getByRole('button', { name: /Notifications, 4 unread/ }).click();
      await shot('bell');
      await page.getByText('View all notifications').click();
      await wait('Yesterday');
      for (const width of [320, 390, 768]) {
        await page.setViewportSize({ width, height: 844 });
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
        if (width === 390) {
          await page.evaluate(() => document.documentElement.classList.add('dark'));
          await shot('mobilecentre');
          await page.evaluate(() => document.documentElement.classList.remove('dark'));
        }
      }
      await page.setViewportSize({ width: 1280, height: 960 });
      await btn('Hide amounts');
      await wait('Private update');
      await btn('Show amounts');
      await wait('Budget alert');
      await btn('Mark all as read');
      await wait('0 unread');
      await btn('Unread');
      await wait('No unread notifications');
      await shot('emptycentre');
      await page.getByRole('link', { name: 'Notification preferences' }).click();
      await page.waitForURL('**/settings?section=notifications');
      await page.setViewportSize({ width: 390, height: 844 });
      await page.getByRole('button', { name: /Notifications, 0 unread/ }).click();
      await page.locator('.noticePop').waitFor();
      await shot('mobilebell');
      await page.keyboard.press('Escape');
      await page.setViewportSize({ width: 1280, height: 960 });
      console.info('PASS notifications read, filters, deep link, dropdown, mobile dark, privacy, read all');
      await logout();
      await login(1);
      await setup(1);
      const second = (await get('me')).data.id,
        wallet = (await get('wallets')).data[0].id;
      expect(second !== owner).toBe(true);
      expect((await get('transactions/' + tx.id)).status).toBe(404);
      expect((await get('savings/' + goal.id + '?image=true')).status).toBe(404);
      expect((await get('transactions')).data).toHaveLength(0);
      await logout();
      await login(0);
      await dashboard();
      expect((await get('me')).data.id === owner).toBe(true);
      expect((await get('wallets/' + wallet)).status).toBe(404);
      await go('/app/notifications');
      await wait('0 unread');
      expect(await page.locator('.fresh').count()).toBe(0);
      await image();
      await verify();
      console.info('PASS A→B→A stable profiles, cross-owner denials and read state');
      await ctx.close();
      await stop();
      await start();
      await launch();
      await go('/app');
      await dashboard();
      await verify();
      await image();
      await shot('savedwish');
      console.info('PASS Next and Express restart with database reconnect');
      await btn('Edit');
      const sample = await page.evaluate(() => {
        const canvas = document.createElement('canvas');
        canvas.width = 600;
        canvas.height = 260;
        const c = canvas.getContext('2d')!;
        c.fillStyle = 'white';
        c.fillRect(0, 0, 600, 260);
        c.fillStyle = 'black';
        c.font = 'bold 36px Arial';
        c.fillText('Headphones', 40, 70);
        c.fillText('INR 2500', 40, 150);
        return canvas.toDataURL().split(',')[1]!;
      });
      await page
        .locator('dialog[open] input[type=file]')
        .setInputFiles({ name: 'price.png', mimeType: 'image/png', buffer: Buffer.from(sample, 'base64') });
      await btn('Suggest price');
      await wait('Confirm ₹2500 as target');
      expect(await field('targetPaise').inputValue()).toBe('2000.00');
      await btn('Confirm ₹2500 as target');
      expect(await field('targetPaise').inputValue()).toBe('2500');
      await save();
      await image();
      expect(
        (await db.savingsGoal.findUniqueOrThrow({ where: { id: goal.id } })).imageId !== goal.imageId,
      ).toBe(true);
      await btn('Edit');
      await btn('Remove photo');
      await save();
      await page.reload();
      await wait('Reserve');
      expect(await page.locator('.wishImage').count()).toBe(0);
      expect((await get('savings/' + goal.id + '?image=true')).status).toBe(404);
      await logout();
      await login(1);
      await wait('₹300');
      expect((await get('me')).data.id === second).toBe(true);
      sessions.clear();
      expect((await get('wallets')).status).toBe(401);
      console.info('PASS replacement and removal, B preserved and revoked access denied');
    } catch (error) {
      if (page && !page.isClosed()) {
        console.info('Stage', new URL(page.url()).pathname, await page.locator('[role=alert]').count());
        await page.screenshot({ path: root + 'tmp/restore-stage.png' }).catch(() => null);
      }
      throw error;
    } finally {
      await ctx?.close();
      await stop();
      const { tick } = await import('../src/modules/finance/jobs');
      for (const p of await db.profile.findMany({
        where: { issuer, subject: { in: ids } },
        select: { id: true },
      })) {
        if (await db.wishlistImage.count({ where: { ownerId: p.id, deleteAfter: { lte: new Date() } } }))
          await tick(p.id);
      }
      await db.profile.updateMany({ where: { issuer, subject: { in: ids } }, data: { status: 'DISABLED' } });
      await db.$disconnect();
      await rm(dir, { recursive: true, force: true });
      vi.unstubAllGlobals();
    }
  },
  360000,
);

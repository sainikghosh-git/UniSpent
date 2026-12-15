import { vi, it, expect, beforeAll, afterAll, describe } from 'vitest';
import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import type { Server } from 'node:http';
import type { PrismaClient } from '@prisma/client';
const date = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Kolkata' }).format(new Date()),
  users = [randomUUID(), randomUUID()];
let api: string,
  server: Server,
  db: PrismaClient,
  alice: string,
  bob: string,
  a: string,
  b: string,
  c: string;
const call = async (
  path: string,
  body?: object,
  who = 0,
  method = body ? 'POST' : 'GET',
  key: string = randomUUID(),
) => {
  const r = await fetch(api + path, {
    method,
    headers: {
      Origin: 'http://localhost:4000',
      'Content-Type': 'application/json',
      'x-fixture': String(who),
      'Idempotency-Key': key,
    },
    body: JSON.stringify(body),
  });
  const j = await r.json();
  return { status: r.status, data: j.data, error: j.error?.code };
};
const success = async (...args: Parameters<typeof call>) => {
  const r = await call(...args);
  expect(r.status, args[0] + ' ' + r.error).toBeLessThan(300);
  return r.data;
};
const wallet = (name: string) => ({
  name,
  kind: 'CASH',
  openingBalancePaise: '1000000',
  effectiveDate: date,
});
const expense = () => ({
  walletId: a,
  amountPaise: '1000',
  effectiveDate: date,
  kind: 'EXPENSE',
  paymentMethod: 'UPI',
});
describe.skipIf(process.env.TEST_FINANCE !== '1')('development financial integration', () => {
  beforeAll(async () => {
    const u = new URL(process.env.DATABASE_URL!);
    if (
      u.hostname !== 'ep-royal-forest-bixbnngq-pooler.c-5.ap-southeast-1.aws.neon.tech' ||
      u.username !== 'unispent_api' ||
      u.pathname !== '/neondb' ||
      u.searchParams.get('sslmode') !== 'verify-full'
    )
      throw Error('development only');
    process.env.RATE_LIMIT_WRITE_PER_MINUTE = '500';
    process.env.LOG_LEVEL = 'fatal';
    vi.doMock('../src/modules/identity/provider', () => ({
      identify: async (req: { headers: Record<string, string> }) => {
        const subject = users[Number(req.headers['x-fixture'])];
        if (!subject) throw Error('no fixture');
        return {
          issuer: 'https://financial-fixture.invalid',
          subject,
          email: subject + '@example.invalid',
          displayName: 'Fixture',
        };
      },
    }));
    db = (await import('../src/config/prisma')).prisma;
    server = (await import('../src/app')).createApp().listen(0, '127.0.0.1');
    await once(server, 'listening');
    api = 'http://127.0.0.1:' + (server.address() as { port: number }).port + '/api/v1';
    alice = (await success('/me')).id;
    bob = (await success('/me', undefined, 1)).id;
    a = (await success('/wallets', wallet('A'))).id;
    b = (await success('/wallets', wallet('B'))).id;
    c = (await success('/wallets', wallet('C'), 1)).id;
  }, 60000);
  afterAll(async () => {
    server?.close();
    if (db) {
      await db.profile.updateMany({
        where: { subject: { in: users }, issuer: 'https://financial-fixture.invalid' },
        data: { status: 'DISABLED' },
      });
      await db.$disconnect();
    }
  }, 20000);
  it('parallel transfers, expenses and idempotent retry', async () => {
    const send = (fromWalletId: string, toWalletId: string) =>
      success('/transfers', { fromWalletId, toWalletId, effectiveDate: date, amountPaise: '600' });
    await Promise.all([send(a, b), send(b, a)]);
    await Promise.all([success('/transactions', expense()), success('/transactions', expense())]);
    const key = randomUUID(),
      run = () => success('/transactions', expense(), 0, 'POST', key);
    const pair = await Promise.all([run(), run()]);
    expect(pair[0].id).toBe(pair[1].id);
    expect((await call('/transactions', { ...expense(), amountPaise: '5' }, 0, 'POST', key)).status).toBe(
      409,
    );
    expect((await success('/wallets/' + a)).balancePaise).toBe('997000');
  }, 60000);
  it('refund cap, revision, reversal, denied access and rollback', async () => {
    const t = await success('/transactions', expense());
    const refund = (n: string) =>
      call('/transactions/' + t.id + '/refunds', { walletId: a, effectiveDate: date, amountPaise: n });
    expect((await refund('400')).status).toBeLessThan(300);
    expect((await refund('600')).status).toBeLessThan(300);
    expect((await refund('1')).error).toBe('REFUND_CAP_EXCEEDED');
    const x = await success('/transactions', expense());
    await success('/transactions/' + x.id, { expectedVersion: 1, amountPaise: '12' }, 0, 'PATCH');
    await success('/transactions/' + x.id, { expectedVersion: 2, reason: 'mistake' }, 0, 'DELETE');
    expect(
      (await call('/transactions/' + x.id, { expectedVersion: 2, reason: 'duplicate' }, 0, 'DELETE')).status,
    ).toBe(409);
    expect(
      (await call('/transfers', { fromWalletId: a, toWalletId: c, effectiveDate: date, amountPaise: '50' }))
        .status,
    ).toBe(404);
    expect((await call('/transactions', { ...expense(), receiptId: randomUUID() })).status).toBe(409);
    expect((await success('/wallets/' + a)).balancePaise).toBe('997000');
  }, 60000);
  it('database rejects unbalanced and cross-owner journals', async () => {
    const w = await db.wallet.findUniqueOrThrow({ where: { id: a } });
    for (const ownerId of [alice, bob])
      await expect(
        db.ledgerEntry.create({
          data: {
            ownerId,
            eventType: 'INVALID',
            effectiveDate: new Date(date),
            postings: { create: { ownerId, accountId: w.accountId, signedPaise: 1n } },
          },
        }),
      ).rejects.toThrow();
    expect(
      await db.ledgerEntry.count({ where: { ownerId: { in: [alice, bob] }, eventType: 'INVALID' } }),
    ).toBe(0);
  }, 20000);
  it('planning, concurrent savings, underfunding and dashboard', async () => {
    const { plus } = await import('../src/modules/finance/core');
    const cycle = { cadence: 'WEEKLY', startDate: date, endExclusive: plus(date, 7), expectedPaise: '50000' };
    expect((await success('/budgets/safe-to-spend')).status).toBe('NEEDS_SETUP');
    const period = await success('/allowance-cycles', cycle);
    expect((await call('/allowance-cycles', cycle)).status).toBe(409);
    const limit = await success('/budgets', { cycleId: period.id, limitPaise: '100' });
    expect(limit.spentPaise).toBeDefined();
    const w = await success('/wallets', { ...wallet('Reserve'), openingBalancePaise: '500000' });
    const save = await success('/savings', { label: 'Fees', targetPaise: '400000' });
    const path = '/savings/' + save.id;
    const reserve = (amountPaise: string) => call(path + '/reserve', { walletId: w.id, amountPaise });
    const pair = await Promise.all([reserve('200000'), reserve('200000')]);
    expect(pair.map((x) => x.status)).toEqual([200, 200]);
    expect((await reserve('200000')).error).toBe('INSUFFICIENT_FUNDS_FOR_RESERVATION');
    expect((await success(path)).status).toBe('COMPLETED');
    expect((await success('/wallets/' + w.id)).balancePaise).toBe('500000');
    expect((await call(path + '/archive', { expectedVersion: 3 })).status).toBe(409);
    await success('/transactions', { ...expense(), walletId: w.id, amountPaise: '100001' });
    const dash = await success('/dashboard/overview');
    expect(dash.distribution.find((x: { walletId: string }) => x.walletId === w.id).underfunded).toBe(true);
    expect(dash.alerts[0].spentPaise).toBe(dash.expensePaise);
    expect(dash.safeToSpend.daysRemaining).toBe(7);
    expect(dash.forecast.status).toBe('INSUFFICIENT_HISTORY');
    const releases = await Promise.all(
      [1, 2].map(() => call(path + '/release', { walletId: w.id, amountPaise: '400000' })),
    );
    expect(releases.map((x) => x.status).sort()).toEqual([200, 409]);
    await success('/savings/' + save.id + '/archive', { expectedVersion: 4 });
    const simulated = await success('/budgets/simulate', { purchasePaise: '120' });
    expect(BigInt(simulated.before.availablePaise) - BigInt(simulated.after.availablePaise)).toBe(120n);
    await success('/wallets', { ...wallet('Excluded'), includeInBudget: false });
    expect((await success('/budgets/safe-to-spend')).availablePaise).toBe(simulated.before.availablePaise);
    expect((await call('/transactions', { ...expense(), effectiveDate: plus(date, -1) })).status).toBe(422);
    const cat = await success('/categories', { label: 'Fixture', kind: 'EXPENSE' });
    expect((await call('/transactions', { ...expense(), categoryId: cat.id, kind: 'INCOME' })).status).toBe(
      404,
    );
    await success('/allowance-cycles/' + period.id + '/close', { expectedVersion: 1 });
  }, 150000);
  it('recurring replay, skip, pause and immutable paid history', async () => {
    const { plus } = await import('../src/modules/finance/core');
    const { generate } = await import('../src/modules/finance/recurring');
    const input = {
      walletId: a,
      kind: 'EXPENSE',
      amountPaise: '500',
      label: 'Weekly',
      cadence: 'WEEKLY',
      anchorDate: date,
      timezone: 'Asia/Kolkata',
    };
    const rule = await success('/recurring', input);
    const occurrences = () => success('/recurring/occurrences');
    const rows = await occurrences();
    expect(rows[0].status).toBe('DUE');
    expect(rows[0].transactionId).toBeNull();
    await db.$transaction(
      async (tx) => {
        await generate(tx, alice, plus(date, 33));
      },
      { timeout: 20000 },
    );
    expect((await occurrences()).length).toBe(rows.length);
    const confirm = () => call('/recurring/occurrences/' + rows[0].id + '/confirm', {});
    expect((await Promise.all([confirm(), confirm()])).map((x) => x.status).sort()).toEqual([200, 409]);
    await success('/recurring/occurrences/' + rows[1].id + '/skip', {});
    const path = '/recurring/' + rule.id;
    await success(path + '/pause', { expectedVersion: rule.version });
    await success(path + '/resume', { expectedVersion: rule.version + 1 });
    await success(path, { expectedVersion: rule.version + 2, amountPaise: '777' }, 0, 'PATCH');
    const history = await occurrences();
    expect(history[0].scheduledPaise).toBe('500');
    expect(history[0].status).toBe('POSTED');
    expect(history[1].status).toBe('SKIPPED');
    expect(history[2].scheduledPaise).toBe('777');
    await success(path + '/archive', { expectedVersion: rule.version + 3 });
  }, 120000);
});

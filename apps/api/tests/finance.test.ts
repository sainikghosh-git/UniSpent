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
});

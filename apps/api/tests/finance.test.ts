import { vi, it, expect, beforeAll, afterAll, describe } from 'vitest';
import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import type { Server } from 'node:http';
import type { PrismaClient } from '@prisma/client';
let contract: typeof import('./contracts') | undefined;
const date = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Kolkata' }).format(new Date()),
  users = Array.from({ length: 5 }, () => randomUUID());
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
  contract?.verify(method, path, r.status, j, body);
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
    if (process.env.TEST_CONTRACT === '1') contract = await import('./contracts');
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
      neon: async (path: string) => new Response(null, { status: path === 'revoke-sessions' ? 200 : 403 }),
      cookie: () => '',
      sessionName: 'fixture',
      identify: async (req: { headers: Record<string, string>; authenticatedAt?: Date }) => {
        if (req.headers['x-fixture'] === '2') req.authenticatedAt = new Date();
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
      contract?.finish();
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
    await success('/allowance-cycles/' + period.id);
    await success('/allowance-cycles/' + period.id, { expectedVersion: 1, carryover: true }, 0, 'PATCH');
    await success('/budgets/' + limit.id);
    await success('/budgets/' + limit.id, { expectedVersion: 1, limitPaise: '900' }, 0, 'PATCH');
    await success('/budgets/' + limit.id + '/archive', { expectedVersion: 2 });
    await success('/allowance-cycles/' + period.id + '/close', { expectedVersion: 2 });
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
    expect(rows[0]).not.toHaveProperty('transactionId');
    expect(rows[0].amountPaise).toBe(input.amountPaise);
    await expect(
      db.$transaction(
        async (tx) => {
          await generate(tx, alice, plus(date, 42));
          throw Error('synthetic worker interruption');
        },
        { timeout: 20000 },
      ),
    ).rejects.toThrow('synthetic worker interruption');
    expect((await occurrences()).length).toBe(rows.length);
    await db.$transaction(
      async (tx) => {
        await generate(tx, alice, plus(date, 33));
      },
      { timeout: 20000 },
    );
    expect((await occurrences()).length).toBe(rows.length);
    const period = await success('/allowance-cycles', {
      cadence: 'WEEKLY',
      startDate: date,
      endExclusive: plus(date, 7),
    });
    const before = await success('/budgets/safe-to-spend');
    expect(before.fixedPaise).toBe('500');
    const confirm = () => call('/recurring/occurrences/' + rows[0].id + '/confirm', {});
    expect((await Promise.all([confirm(), confirm()])).map((x) => x.status).sort()).toEqual([200, 409]);
    const after = await success('/budgets/safe-to-spend');
    expect(after.fixedPaise).toBe('0');
    expect(after.availablePaise).toBe(before.availablePaise);
    await success('/allowance-cycles/' + period.id + '/close', { expectedVersion: 1 });
    await success('/recurring/occurrences/' + rows[1].id + '/skip', {});
    const path = '/recurring/' + rule.id;
    await success(path);
    await success('/recurring');
    await success(path + '/pause', { expectedVersion: rule.version });
    await success(path + '/resume', { expectedVersion: rule.version + 1 });
    await success(path, { expectedVersion: rule.version + 2, amountPaise: '777' }, 0, 'PATCH');
    const history = await occurrences();
    expect(history[0].amountPaise).toBe('500');
    expect(history[0].status).toBe('POSTED');
    expect(history[1].status).toBe('SKIPPED');
    expect(history[2].amountPaise).toBe('777');
    await success(path + '/archive', { expectedVersion: rule.version + 3 });
  }, 120000);
  it('consent, private guests, concurrent partial settlement and bilateral reversal', async () => {
    const email = users[1] + '@example.invalid';
    const invite = await success('/friends/invite', { email });
    expect((await call('/invitations/accept', { token: invite.id })).status).toBe(404);
    await success('/invitations/accept', { token: invite.id }, 1);
    const g = await success('/groups', { label: 'Dinner' });
    const path = '/groups/' + g.id,
      member = path + '/members';
    const [friend] = await success('/friends');
    const membership = await success(member, { friendId: friend.id });
    expect((await call(member, undefined, 1)).status).toBe(404);
    await success('/invitations/accept', { token: membership.id }, 1);
    const guest = await success('/friends/guests', { displayName: 'Private guest' });
    const stranger = await success(member, { guestContactId: guest.id });
    const members = await success(member, undefined, 1);
    expect(members.find((x: { id: string }) => x.id === stranger.id).displayName).toBe('Guest');
    const payer = members.find((x: { role: string }) => x.role === 'OWNER').id,
      participant = members.find((x: { isSelf: boolean }) => x.isSelf).id;
    const bill = {
      payerMemberId: payer,
      walletId: a,
      amountPaise: '90000',
      mode: 'EQUAL',
      effectiveDate: date,
      shares: [payer, participant, stranger.id].map((memberId) => ({ memberId })),
    };
    const preview = await success(path + '/expenses/preview', bill);
    expect(preview.shares[0].amountPaise).toBe('30000');
    const before = await success('/dashboard/overview');
    const row = await success(path + '/expenses', bill);
    const after = await success('/dashboard/overview');
    expect(BigInt(after.expensePaise) - BigInt(before.expensePaise)).toBe(30000n);
    expect(BigInt(before.balancePaise) - BigInt(after.balancePaise)).toBe(90000n);
    expect(after.owedPaise).toBe('60000');
    expect((await success('/budgets/safe-to-spend', undefined, 1)).obligationsPaise).toBe('0');
    const pay = {
      groupId: g.id,
      payerMemberId: participant,
      receiverMemberId: payer,
      walletId: c,
      amountPaise: '20000',
      effectiveDate: date,
    };
    expect((await call('/settlements', pay, 1)).status).toBe(409);
    expect((await call('/settlements', { ...pay, payerMemberId: stranger.id }, 1)).status).toBe(404);
    const shared = '/shared-expenses/' + row.id;
    expect(JSON.stringify(await success(shared, undefined, 1))).not.toContain(a);
    await success(shared + '/confirm', { expectedVersion: 1 }, 1);
    expect((await success('/budgets/safe-to-spend', undefined, 1)).obligationsPaise).toBe('30000');
    const pair = await Promise.all([call('/settlements', pay, 1), call('/settlements', pay, 1)]);
    expect(pair.map((x) => x.status).sort()).toEqual([201, 409]);
    const base = '/settlements/' + pair.find((x) => x.status === 201)!.data.id;
    const confirm = () => call(base + '/confirm', { expectedVersion: 1, walletId: a });
    expect((await Promise.all([confirm(), confirm()])).map((x) => x.status).sort()).toEqual([200, 409]);
    const dash = await success('/dashboard/overview');
    expect(dash.owedPaise).toBe('40000');
    expect(dash.incomePaise).toBe(before.incomePaise);
    expect((await success('/budgets/safe-to-spend', undefined, 1)).obligationsPaise).toBe('10000');
    await success(base + '/reverse', { expectedVersion: 2, reason: 'Correction' });
    await success(base + '/reverse', { expectedVersion: 3, reason: 'Agreed' }, 1);
    await success(shared + '/reverse', { expectedVersion: 2, reason: 'Correction' }, 1);
    await success(shared + '/reverse', { expectedVersion: 3, reason: 'Correction' });
    expect((await success('/dashboard/overview')).balancePaise).toBe(before.balancePaise);
    const again = await success(path + '/expenses', bill);
    const next = '/shared-expenses/' + again.id;
    await success(next + '/dispute', { expectedVersion: 1, reason: 'Incorrect' }, 1);
    await success(next + '/reverse', { expectedVersion: 2, reason: 'Correction' });
    for (const read of [path, path + '/expenses', path + '/balances', '/groups', '/settlements'])
      await success(read);
    await success(member + '/' + participant, {}, 0, 'DELETE');
    const fresh = await success(path + '/invite', { email });
    await success('/invitations/decline', { token: fresh.id }, 1);
    await success(path, { label: 'Updated', expectedVersion: 1 }, 0, 'PATCH');
    await success(path + '/archive', { expectedVersion: 2 });
    await success('/friends/' + friend.id, {}, 0, 'DELETE');
  }, 200000);
  it.skipIf(!process.env.NEON_STORAGE_SECRET_ACCESS_KEY)(
    'private storage upload, signed download and deletion',
    async () => {
      const image = Buffer.from(
        'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
        'base64',
      );
      async function upload(data: Buffer) {
        const form = new FormData();
        form.set('file', new Blob([new Uint8Array(data)], { type: 'image/png' }), 'test.png');
        form.set('storeOriginal', 'true');
        const r = await fetch(api + '/receipts', {
          method: 'POST',
          headers: { Origin: 'http://localhost:4000', 'x-fixture': '0', 'Idempotency-Key': randomUUID() },
          body: form,
        });
        const j = await r.json();
        contract?.verify('POST', '/receipts', r.status, j);
        return { status: r.status as number, id: j.data?.id as string, error: j.error?.code };
      }
      expect((await upload(image)).status).toBe(403);
      await success('/me', { retainReceipts: true }, 0, 'PATCH');
      expect((await upload(Buffer.from('invalid'))).status).toBe(422);
      const created = await upload(image);
      expect(created.status, created.error).toBe(201);
      const path = '/receipts/' + created.id;
      try {
        expect((await upload(image)).status).toBe(409);
        expect((await call(path + '/download', undefined, 1)).status).toBe(404);
        expect((await call(path, {}, 1, 'DELETE')).status).toBe(404);
        await success(path);
        const link = await success(path + '/download');
        const raw = await fetch(link.url.split('?')[0]).catch(() => null);
        expect(raw?.status).toBeOneOf([401, 403, 404]);
        const response = await fetch(link.url).catch(() => null);
        expect(response?.status).toBe(200);
        expect(Buffer.from(await response!.arrayBuffer()).equals(image)).toBe(true);
        await success('/transactions', { ...expense(), receiptId: created.id });
      } finally {
        await success(path, {}, 0, 'DELETE');
      }
      expect((await call(path + '/download')).status).toBe(404);
    },
    90000,
  );
  it('draft review, rollback, duplicate reference, expired draft and failed UPI', async () => {
    const before = await db.transaction.count({ where: { ownerId: alice } });
    const draft = await success('/ai/parse-expense', {
      text: 'Aaj auto mein 50 aur lunch mein 120 kharch hue',
      locale: 'hinglish',
    });
    expect(draft.candidates.map((x: { amountPaise: string }) => x.amountPaise)).toEqual(['5000', '12000']);
    expect(await db.transaction.count({ where: { ownerId: alice } })).toBe(before);
    const path = '/input-drafts/' + draft.draftId + '/confirm';
    const rows = draft.candidates.map((x: { candidateId: string; amountPaise: string }) => ({
      candidateId: x.candidateId,
      transaction: { ...expense(), amountPaise: x.amountPaise },
    }));
    expect((await call(path, {})).status).toBe(400);
    expect(
      (
        await call(path, {
          rows: [rows[0], { ...rows[1], transaction: { ...rows[1].transaction, walletId: c } }],
        })
      ).status,
    ).toBe(404);
    expect(await db.transaction.count({ where: { ownerId: alice } })).toBe(before);
    const key = randomUUID();
    const run = () => success(path, { rows }, 0, 'POST', key);
    const result = await Promise.all([run(), run()]);
    expect(result[1][0].id).toBe(result[0][0].id);
    const scan = (status: string) =>
      success('/receipts/parse', {
        files: [
          {
            mimeType: 'image/png',
            clientFileId: '1',
            extractedText: 'UPI ' + status + '\nTotal ₹61.05\nUTR 123456789012',
          },
        ],
      });
    const approve = (d: typeof draft) =>
      call('/input-drafts/' + d.draftId + '/confirm', {
        rows: [
          {
            candidateId: d.candidates[0].candidateId,
            transaction: { ...expense(), amountPaise: '6105' },
            overridePossibleDuplicate: true,
          },
        ],
      });
    const failed = await scan('Failed');
    expect(failed.candidates[0].amountPaise).toBeNull();
    expect((await approve(failed)).status).toBe(422);
    const good = await scan('Successful');
    expect(good.candidates[0].amountPaise).toBe('6105');
    expect((await approve(good)).status).toBe(201);
    expect((await approve(await scan('Successful'))).error).toBe('DUPLICATE_RECEIPT');
    await db.inputDraft.update({ where: { id: failed.draftId }, data: { expiresAt: new Date(0) } });
    expect((await approve(failed)).error).toBe('DRAFT_CLOSED');
  }, 120000);
  it('export privacy, notification retries, support and restricted admin', async () => {
    const { tick } = await import('../src/modules/finance/jobs');
    await success('/me', { privacyMode: true, notificationPreferences: { weekly: true } }, 0, 'PATCH');
    await tick(alice);
    await tick(alice);
    const items = await success('/notifications');
    expect(items.filter((x: { type: string }) => x.type === 'WEEKLY_RECAP')).toHaveLength(1);
    const mark = '/notifications/' + items[0].id + '/read';
    expect((await call(mark, {}, 1)).status).toBe(404);
    await success(mark, {});
    await success('/notifications/read-all', {});
    expect((await call('/admin/feedback')).status).toBe(403);
    expect((await call('/admin/metrics')).status).toBe(403);
    expect((await call('/account', { confirm: true }, 0, 'DELETE')).status).toBe(403);
    await success('/feedback', { type: 'SUPPORT', message: 'Test only' });
    await success('/contact', { type: 'BUG', message: 'Synthetic test' });
    await success('/transactions', { ...expense(), description: '=SUM(1,2)' });
    const path = '/reports/exports';
    expect((await call(path, { scope: 'TRANSACTIONS', format: 'CSV' })).status).toBe(403);
    for (const format of ['CSV', 'PDF', 'JSON']) {
      const job = await success(path, {
        format,
        scope: format === 'JSON' ? 'PERSONAL_DATA' : 'TRANSACTIONS',
        confirmUnmasked: true,
      });
      await success(path + '/' + job.id);
      const url = path + '/' + job.id + '/download';
      expect((await call(url, undefined, 1)).status).toBe(404);
      const result = await fetch(api + url, { headers: { 'x-fixture': '0' } });
      contract?.verify('GET', url, result.status, null);
      expect(result.status).toBe(200);
      const body = await result.text();
      if (format === 'PDF') expect(body.startsWith('%PDF-')).toBe(true);
      if (format === 'CSV') expect(body.includes("'=SUM")).toBe(true);
      if (format === 'JSON') expect(JSON.parse(body).profile.id).toBe(alice);
    }
  }, 120000);
  it('application contract and CRUD workflows', async () => {
    await success(
      '/onboarding',
      { profile: { displayName: 'Fixture' }, wallets: [{ ...wallet('Start'), openingBalancePaise: '0' }] },
      1,
    );
    for (const path of [
      'health',
      'ready',
      'wallets',
      'categories',
      'transactions',
      'allowance-cycles',
      'budgets',
      'savings',
      'budgets/forecast',
      'analytics/overview',
      'analytics/calendar',
      'analytics/trends',
      'analytics/weekly-recap',
    ])
      await success('/' + path);
    const w = await success('/wallets', { ...wallet('Empty'), openingBalancePaise: '0' });
    const path = '/wallets/' + w.id;
    await success(path, { name: 'Other', expectedVersion: 1 }, 0, 'PATCH');
    const adjustment = await success(path + '/adjust', {
      deltaPaise: '12',
      reason: 'Reconcile',
      effectiveDate: date,
    });
    await success('/transactions/' + adjustment.id);
    await success(path + '/adjust', { deltaPaise: '-12', reason: 'Reconcile', effectiveDate: date });
    await success(path + '/archive', { expectedVersion: 2 });
    const category = await success('/categories', { label: 'Misc', kind: 'EXPENSE' });
    const cat = '/categories/' + category.id;
    await success(cat);
    await success(cat, { expectedVersion: 1, label: 'Miscellaneous' }, 0, 'PATCH');
    await success(cat + '/archive', { expectedVersion: 2 });
    const favorite = await success('/favorites', { label: 'Coffee', transaction: expense() });
    await success('/favorites');
    await success('/favorites/' + favorite.id, {}, 0, 'DELETE');
    const goal = await success('/savings', { label: 'Small', targetPaise: '100' });
    await success('/savings/' + goal.id, { label: 'Edited', expectedVersion: 1 }, 0, 'PATCH');
    const draft = await success('/ai/parse-expense', { text: '10 tea' });
    await success('/input-drafts/' + draft.draftId, {}, 0, 'DELETE');
  }, 180000);
  it('scoped administration and recently authenticated deletion request', async () => {
    const { getEnv } = await import('../src/config/env');
    const env = getEnv(),
      previous = env.ADMIN_PROFILE_IDS;
    try {
      env.ADMIN_PROFILE_IDS = bob;
      const metrics = await success('/admin/metrics', undefined, 1);
      expect(metrics.activeAccounts).toBeGreaterThan(0);
      const feedback = await success('/admin/feedback', undefined, 1);
      expect(feedback.every((r: object) => !('contactEmail' in r) && !('ownerId' in r))).toBe(true);
    } finally {
      env.ADMIN_PROFILE_IDS = previous;
    }
    const profile = await success('/me', undefined, 2);
    const result = await success('/account', { confirm: true }, 2, 'DELETE');
    expect(result.status).toBe('PENDING');
    expect((await call('/me', undefined, 2)).status).toBe(403);
    expect(await db.deletionJob.count({ where: { ownerId: profile.id, status: 'PENDING' } })).toBe(1);
  }, 45000);
  it('executes the twelve Postman ledger request templates against Express', async () => {
    const { readFileSync } = await import('node:fs');
    const collection = JSON.parse(
      readFileSync(new URL('../../../contracts/postman/collection.json', import.meta.url), 'utf8'),
    );
    const variables: Record<string, string> = { today: date, baseUrl: '' };
    const resolve = (s: string) =>
      s.replace(/\{\{(\w+)\}\}/g, (_, key) => {
        if (!(key in variables)) throw Error('Missing ' + key);
        return variables[key]!;
      });
    const steps = collection.item.find(
      (x: { name: string }) => x.name === 'Development ledger walkthrough',
    ).item;
    expect(steps).toHaveLength(12);
    for (const { name, request } of steps) {
      const path = resolve(request.url);
      expect(path).toMatch(/^\/[a-z]/);
      const result = await call(
        path,
        request.body ? JSON.parse(resolve(request.body.raw)) : undefined,
        0,
        request.method,
      );
      expect(result.status, name).toBe(['post_wallets', 'post_transactions'].includes(name) ? 201 : 200);
      if (name === 'post_wallets') variables.walletId = result.data.id;
      if (name === 'post_transactions') variables.transactionId = result.data.id;
      if (name === 'get_transactions_id') expect(result.data.walletId).toBe(variables.walletId);
    }
  }, 90000);
  it('posted allowance, revision, refund reversal and budget horizon reconcile to the ledger', async () => {
    const { plus } = await import('../src/modules/finance/core');
    const period = await success('/allowance-cycles', {
      startDate: date,
      endExclusive: plus(date, 30),
      nextAllowanceDate: plus(date, 5),
      cadence: 'IRREGULAR',
      expectedPaise: '500000',
    });
    const path = '/allowance-cycles/' + period.id;
    const start = await success('/dashboard/overview');
    expect(period.receivedPaise).toBe('0');
    expect(start.safeToSpend.daysRemaining).toBe(5);
    const income = await success('/transactions', {
      ...expense(),
      kind: 'INCOME',
      amountPaise: '400000',
      isAllowance: true,
    });
    expect(income.isAllowance).toBe(true);
    await success('/transactions/' + income.id, { expectedVersion: 1, amountPaise: '500000' }, 0, 'PATCH');
    expect((await success(path)).receivedPaise).toBe('500000');
    expect((await call('/transactions', { ...expense(), isAllowance: true })).status).toBe(422);
    const expenseRow = await success('/transactions', expense());
    const refund = await success('/transactions/' + expenseRow.id + '/refunds', {
      amountPaise: '100',
      effectiveDate: date,
      walletId: a,
    });
    await success('/transactions/' + refund.id, { expectedVersion: 1, reason: 'Mistake' }, 0, 'DELETE');
    const dashboard = await success('/dashboard/overview');
    expect(dashboard.refundPaise).toBe(start.refundPaise);
    expect(dashboard.currentCycle.receivedPaise).toBe('500000');
    expect(BigInt(dashboard.incomePaise) - BigInt(start.incomePaise)).toBe(500000n);
    expect(BigInt(dashboard.safeToSpend.availablePaise) - BigInt(start.safeToSpend.availablePaise)).toBe(
      499000n,
    );
    await success(path + '/close', { expectedVersion: 1 });
  }, 90000);
  it('matches V1 through V11 to committed journals and V48 to simultaneous reservations', async () => {
    const { readFileSync } = await import('node:fs');
    const vectors = JSON.parse(
      readFileSync(new URL('../../../tests/financial-vectors.json', import.meta.url), 'utf8'),
    ).vectors;
    const ledger = Object.values(vectors.ledger_invariants) as { expected: Record<string, string> }[];
    const me = (await success('/me', undefined, 3)).id,
      peer = (await success('/me', undefined, 4)).id;
    const callAs = (path: string, body?: object) => success(path, body, 3);
    async function verify(index: number, ownerId: string, eventType: string, sourceId: string) {
      const entry = await db.ledgerEntry.findFirstOrThrow({
        where: { ownerId, eventType, sourceId },
        include: { postings: { include: { account: true } } },
      });
      const net = (type: string) =>
        entry.postings.reduce(
          (n, p) => n + (p.account.type === type || p.account.purpose === type ? p.signedPaise : 0n),
          0n,
        );
      const actual: Record<string, bigint> = {
        walletDeltaPaise: net('WALLET'),
        combinedWalletDeltaPaise: net('WALLET'),
        expenseDeltaPaise: net('EXPENSE'),
        incomeDeltaPaise: -net('INCOME'),
        receivableDeltaPaise: net('SPLIT_RECEIVABLE'),
        payableIncreasePaise: -net('SPLIT_PAYABLE'),
        payableDecreasePaise: net('SPLIT_PAYABLE'),
      };
      for (const [field, expected] of Object.entries(ledger[index - 1]!.expected))
        expect(String(actual[field]), 'V' + index + ' ' + field).toBe(expected);
    }
    const w = (await callAs('/wallets', { ...wallet('Vector'), openingBalancePaise: '500000' })).id;
    const second = (await callAs('/wallets', { ...wallet('Other'), openingBalancePaise: '0' })).id;
    const peerWallet = (await success('/wallets', wallet('Participant'), 4)).id;
    await verify(1, me, 'OPENING', w);
    const target = await callAs('/savings', { label: 'Test', targetPaise: '500000' });
    await Promise.all(
      [1, 2].map(() => callAs('/savings/' + target.id + '/reserve', { walletId: w, amountPaise: '200000' })),
    );
    expect((await callAs('/budgets/safe-to-spend')).availablePaise).toBe(
      String(vectors.savings_reservations.two_concurrent_reservations.expected_available_after),
    );
    const record = { walletId: w, effectiveDate: date, paymentMethod: 'CASH' };
    const income = await callAs('/transactions', {
      ...record,
      kind: 'INCOME',
      isAllowance: true,
      amountPaise: '500000',
    });
    await verify(2, me, 'ALLOWANCE', income.id);
    const paid = await callAs('/transactions', { ...record, kind: 'EXPENSE', amountPaise: '10000' });
    await verify(3, me, 'EXPENSE', paid.id);
    const transfer = await callAs('/transfers', {
      fromWalletId: w,
      toWalletId: second,
      effectiveDate: date,
      amountPaise: '50000',
    });
    await verify(4, me, 'TRANSFER', transfer.id);
    const refund = (amountPaise: string) => ({ walletId: w, effectiveDate: date, amountPaise });
    const route = '/transactions/' + paid.id + '/refunds';
    expect((await call(route, refund('12000'), 3)).error).toBe('REFUND_CAP_EXCEEDED');
    await verify(5, me, 'REFUND', (await callAs(route, refund('3000'))).id);
    const g = await callAs('/groups', { label: 'Four' }),
      base = '/groups/' + g.id;
    const invite = await callAs(base + '/invite', { email: users[4] + '@example.invalid' });
    await success('/invitations/accept', { token: invite.id }, 4);
    for (const displayName of ['One', 'Two']) {
      const guest = await callAs('/friends/guests', { displayName });
      await callAs(base + '/members', { guestContactId: guest.id });
    }
    const members = await callAs(base + '/members');
    const payer = members.find((m: { isSelf: boolean }) => m.isSelf).id;
    const other = members.find(
      (m: { role: string; status: string }) => m.role === 'MEMBER' && m.status === 'ACTIVE',
    ).id;
    const split = {
      walletId: w,
      payerMemberId: payer,
      amountPaise: '120000',
      mode: 'EQUAL',
      effectiveDate: date,
      shares: members.map((m: { id: string }) => ({ memberId: m.id })),
    };
    const bill = await callAs(base + '/expenses', split);
    const stored = await db.bill.findUniqueOrThrow({ where: { id: bill.id } });
    await verify(6, me, 'SHARED_EXPENSE', stored.transactionId);
    await success('/shared-expenses/' + bill.id + '/confirm', { expectedVersion: 1 }, 4);
    const obligation = bill.shares.find((s: { memberId: string }) => s.memberId === other).obligationId;
    await verify(7, peer, 'ACCEPT_SHARE', obligation);
    const settlement = await success(
      '/settlements',
      {
        groupId: g.id,
        walletId: peerWallet,
        payerMemberId: other,
        receiverMemberId: payer,
        effectiveDate: date,
        amountPaise: '30000',
      },
      4,
    );
    await callAs('/settlements/' + settlement.id + '/confirm', { expectedVersion: 1, walletId: w });
    await verify(8, me, 'SETTLEMENT', settlement.id);
    await verify(9, peer, 'SETTLEMENT', settlement.id);
    await verify(
      10,
      me,
      'INCOME',
      (await callAs('/transactions', { ...record, kind: 'INCOME', amountPaise: '250000' })).id,
    );
    const zero = await callAs(base + '/expenses', {
      ...split,
      mode: 'EXACT',
      shares: [
        { memberId: payer, amountPaise: '120000' },
        { memberId: other, amountPaise: '0' },
      ],
    });
    await success('/shared-expenses/' + zero.id + '/confirm', { expectedVersion: 1 }, 4);
    await callAs('/shared-expenses/' + zero.id + '/reverse', { expectedVersion: 2, reason: 'Correction' });
  }, 200000);
  it('feedback and read-all replay leave later notifications untouched', async () => {
    const key = randomUUID();
    const feedback = () =>
      success('/feedback', { type: 'SUPPORT', message: 'Delivery check' }, 0, 'POST', key);
    expect((await feedback()).id).toBe((await feedback()).id);
    const read = () => success('/notifications/read-all', {}, 0, 'POST', key);
    const first = await read();
    const n = await db.notification.create({
      data: { type: 'GROUP_UPDATE', ownerId: alice, dedupeKey: randomUUID(), payload: {} },
    });
    expect((await read()).count).toBe(first.count);
    const path = '/notifications/' + n.id + '/read';
    expect((await call(path, {}, 1)).status).toBe(404);
    expect((await db.notification.findUniqueOrThrow({ where: { id: n.id } })).readAt).toBeNull();
    await success(path, {});
  }, 60000);
  it('due bill stays reserved on pause and can be resolved once', async () => {
    const { plus } = await import('../src/modules/finance/core');
    const period = await success('/allowance-cycles', {
      cadence: 'WEEKLY', startDate: date, endExclusive: plus(date, 7),
    }, 1);
    const safe = () => success('/budgets/safe-to-spend', undefined, 1);
    const base = await safe();
    const rule = await success('/recurring', {
      walletId: c, kind: 'EXPENSE', label: 'Due now', cadence: 'WEEKLY',
      amountPaise: '317', anchorDate: date, timezone: 'Asia/Kolkata',
    }, 1);
    const due = (await success('/recurring/occurrences', undefined, 1)).find(
      (o: {ruleId:string}) => o.ruleId === rule.id);
    await success('/recurring/' + rule.id + '/pause', { expectedVersion: 1 }, 1);
    expect((await safe()).fixedPaise).toBe('317');
    const resolve = () => call('/recurring/occurrences/' + due.id + '/confirm', {}, 1);
    expect((await Promise.all([resolve(),resolve()])).map(x=>x.status).sort()).toEqual([200,409]);
    const after = await safe();
    expect(after.fixedPaise).toBe('0');
    expect(BigInt(base.availablePaise) - BigInt(after.availablePaise)).toBe(317n);
    await success('/allowance-cycles/' + period.id + '/close', {expectedVersion:1}, 1);
  }, 90000);
  it('incoming transfer export matches destination history without recording income', async () => {
    const dest = await success('/wallets', {...wallet('Receiving'), openingBalancePaise:'0'});
    const tx = await success('/transfers', {fromWalletId:a,toWalletId:dest.id,effectiveDate:date,amountPaise:'731'});
    const job = await success('/reports/exports',{scope:'TRANSACTIONS',format:'JSON',walletId:dest.id,confirmUnmasked:true});
    const response = await fetch(api+'/reports/exports/'+job.id+'/download',{headers:{'x-fixture':'0'}});
    expect(response.status).toBe(200);
    const report = await response.json();
    expect(report.transactions.map((t:{id:string})=>t.id)).toEqual([tx.id]);
    expect(report.summary.incomePaise).toBe('0');
    expect(report.summary.expensePaise).toBe('0');
  }, 60000);
  it('concurrent refund ceiling and replay leave exactly one matching credit', async () => {
    const paid = await success('/transactions', expense());
    const path = '/transactions/'+paid.id+'/refunds';
    const refund = {walletId:a,effectiveDate:date,amountPaise:'601'};
    const keys = [randomUUID(),randomUUID()];
    const send = (key:string)=>call(path,refund,0,'POST',key);
    const pair = await Promise.all(keys.map(send));
    expect(pair.map(x=>x.status).sort()).toEqual([201,409]);
    const i = pair.findIndex(x=>x.status===201);
    expect((await send(keys[i]!)).data.id).toBe(pair[i]!.data.id);
    expect(await db.transaction.count({where:{ownerId:alice,refundOf:paid.id}})).toBe(1);
  }, 60000);

});

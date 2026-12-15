import { Router } from 'express';
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import type { Bill, Share } from '@prisma/client';
import { prisma as db } from '../../config/prisma';
import {
  type DB,
  activeWallet,
  authorizeCategory,
  check,
  date,
  day,
  found,
  id,
  amount,
  unsigned,
  note,
  expected,
  write,
  list,
  ok,
  sum,
} from './core';
import { group, inform } from './social';
import { split } from './math';
import { account, balance, journal, reverseEntry, effective, type Line } from './ledger';
const input = z.strictObject({
  payerMemberId: id,
  amountPaise: amount,
  effectiveDate: date,
  description: note.optional(),
  walletId: id.optional(),
  categoryId: id.optional(),
  mode: z.enum(['EQUAL', 'PERCENTAGE', 'EXACT', 'CUSTOM']),
  shares: z
    .array(
      z.strictObject({
        memberId: id,
        amountPaise: unsigned.optional(),
        basisPoints: z.int().min(0).max(10000).optional(),
      }),
    )
    .min(2)
    .max(100),
});
function present(b: Bill & { shares: Share[] }) {
  return {
    id: b.id,
    groupId: b.groupId,
    payerMemberId: b.payerMemberId,
    amountPaise: b.amountPaise,
    effectiveDate: day(b.effectiveDate),
    description: b.description,
    status: b.status,
    version: b.version,
    shares: b.shares.map((x) => ({
      memberId: x.memberId,
      obligationId: x.id,
      amountPaise: x.amountPaise,
      paidPaise: x.paid,
      confirmationStatus: x.status,
    })),
  };
}
async function get(tx: DB, uid: string, bid: string) {
  return found(
    await tx.bill.findFirst({
      where: { id: bid, group: { members: { some: { userId: uid, active: true } } } },
      include: { shares: true },
    }),
  );
}
const r = Router();
r.get('/groups/:id/expenses', async (req, res) => {
  const g = await group(db, req.user!.id, id.parse(req.params.id), false);
  list(
    req,
    res,
    (
      await db.bill.findMany({
        where: { groupId: g.id },
        include: { shares: true },
        orderBy: [{ effectiveDate: 'desc' }, { id: 'asc' }],
      })
    ).map(present),
  );
});
r.get('/groups/:id/balances', async (req, res) => {
  const g = await group(db, req.user!.id, id.parse(req.params.id), false);
  const shares = await db.share.findMany({
    where: { bill: { groupId: g.id, status: 'ACTIVE' }, status: { not: 'PAYER' } },
    include: { bill: true },
  });
  const net = (rows: Share[]) => sum(rows.map((x) => x.amountPaise - x.paid));
  list(
    req,
    res,
    g.members.map((m) => ({
      id: m.id,
      memberId: m.id,
      owedPaise: net(shares.filter((x) => x.bill.payerMemberId === m.id)),
      owePaise: net(shares.filter((x) => x.memberId === m.id && x.status === 'ACCEPTED')),
      pendingPaise: net(shares.filter((x) => x.memberId === m.id && x.status !== 'ACCEPTED')),
    })),
  );
});
r.get('/shared-expenses/:id', async (req, res) => {
  ok(res, present(await get(db, req.user!.id, id.parse(req.params.id))));
});
for (const preview of [true, false])
  r.post('/groups/:id/expenses' + (preview ? '/preview' : ''), async (req, res) => {
    const gid = id.parse(req.params.id),
      v = input.parse(req.body),
      uid = req.user!.id,
      n = BigInt(v.amountPaise);
    const values = split(n, v.mode === 'CUSTOM' ? 'EXACT' : v.mode, v.shares);
    const shares = v.shares.map((x, i) => ({ memberId: x.memberId, amountPaise: values[i]! }));
    const payer = found(shares.find((x) => x.memberId === v.payerMemberId));
    async function validate(tx: DB) {
      const g = await group(tx, uid, gid, !preview);
      check(
        g.members.some((m) => m.id === payer.memberId && m.userId === uid),
        'FORBIDDEN',
        403,
      );
      for (const s of shares)
        found(g.members.find((m) => m.id === s.memberId && (!m.guestId || g.creator === uid)));
      return g;
    }
    if (preview) {
      await validate(db);
      ok(res, { amountPaise: n, shares });
      return;
    }
    const bid = await write(req, v, async (tx, a) => {
      const g = await validate(tx);
      effective(v.effectiveDate, a.now);
      const w = await activeWallet(tx, uid, id.parse(v.walletId));
      await authorizeCategory(tx, uid, v.categoryId, 'EXPENSE');
      check((await balance(tx, uid, w.accountId)) >= n, 'INSUFFICIENT_FUNDS');
      const effectiveDate = new Date(v.effectiveDate),
        transactionId = randomUUID();
      const lines: Line[] = [[w.accountId, -n]];
      if (payer.amountPaise)
        lines.push([await account(tx, uid, 'EXPENSE', 'CATEGORY', v.categoryId), payer.amountPaise]);
      if (payer.amountPaise < n)
        lines.push([await account(tx, uid, 'ASSET', 'SPLIT_RECEIVABLE', gid), n - payer.amountPaise]);
      const activeEntryId = await journal(
        tx,
        uid,
        'SHARED_EXPENSE',
        transactionId,
        effectiveDate,
        lines,
        w.id,
        v.categoryId,
      );
      await tx.transaction.create({
        data: {
          id: transactionId,
          ownerId: uid,
          type: 'SHARED_EXPENSE',
          source: 'SPLIT',
          walletId: w.id,
          amountPaise: n,
          effectiveDate,
          categoryId: v.categoryId,
          description: v.description,
          method: 'OTHER',
          version: 1,
          activeEntryId,
        },
      });
      const b = await tx.bill.create({
        data: {
          groupId: gid,
          transactionId,
          payerMemberId: payer.memberId,
          effectiveDate,
          amountPaise: n,
          description: v.description,
          shares: {
            create: shares.map((s) => ({
              ...s,
              status:
                s === payer
                  ? 'PAYER'
                  : g.members.find((m) => m.id === s.memberId)?.guestId
                    ? 'GUEST'
                    : 'PENDING',
            })),
          },
        },
      });
      for (const m of g.members)
        if (m.userId && m.userId !== uid && shares.some((x) => x.memberId === m.id))
          await inform(tx, m.userId, 'bill:' + b.id, { billId: b.id });
      return b.id;
    });
    ok(res, present(await get(db, uid, bid)), 201);
  });
for (const action of ['confirm', 'dispute', 'reverse'])
  r.post('/shared-expenses/:id/' + action, async (req, res) => {
    const bid = id.parse(req.params.id),
      uid = req.user!.id;
    const v = expected
      .extend({
        categoryId: action === 'confirm' ? id.optional() : z.never().optional(),
        reason: action === 'confirm' ? z.never().optional() : note.min(1),
      })
      .parse(req.body);
    await write(req, v, async (tx) => {
      const g = await group(tx, uid, (await get(tx, uid, bid)).groupId);
      const b = await get(tx, uid, bid);
      check(v.expectedVersion === b.version && b.status === 'ACTIVE');
      const m = found(g.members.find((x) => x.userId === uid)),
        s = found(b.shares.find((x) => x.memberId === m.id));
      const payer = found(g.members.find((x) => x.id === b.payerMemberId));
      let status = b.status;
      if (action === 'reverse') {
        check(
          b.shares.every((x) => !x.paid) &&
            !(await tx.settlement.count({ where: { groupId: g.id, status: 'PENDING' } })),
          'REVERSE_ALLOCATIONS_FIRST',
        );
        if (m.id !== b.payerMemberId) {
          check(s.status === 'ACCEPTED' && (s.entryId || s.amountPaise === 0n));
          if (s.entryId) await reverseEntry(tx, uid, s.entryId);
          await tx.share.update({ where: { id: s.id }, data: { status: 'WITHDRAWN', reason: v.reason } });
        } else {
          check(
            !b.shares.some((x) => x.status === 'ACCEPTED' && x.amountPaise > 0n),
            'PARTICIPANT_REVERSAL_REQUIRED',
          );
          const t = await tx.transaction.findUniqueOrThrow({ where: { id: b.transactionId, ownerId: uid } });
          await activeWallet(tx, uid, t.walletId);
          await reverseEntry(tx, uid, found(t.activeEntryId));
          await tx.transaction.update({
            where: { id: t.id },
            data: { status: 'REVERSED', version: { increment: 1 } },
          });
          status = 'REVERSED';
        }
      } else {
        check(s.status === 'PENDING', 'SHARE_NOT_PENDING');
        let entryId;
        if (action === 'confirm') {
          await authorizeCategory(tx, uid, v.categoryId, 'EXPENSE');
          if (s.amountPaise)
            entryId = await journal(
              tx,
              uid,
              'ACCEPT_SHARE',
              s.id,
              b.effectiveDate,
              [
                [await account(tx, uid, 'EXPENSE', 'CATEGORY', v.categoryId), s.amountPaise],
                [await account(tx, uid, 'LIABILITY', 'SPLIT_PAYABLE', g.id), -s.amountPaise],
              ],
              undefined,
              v.categoryId,
            );
        }
        await tx.share.update({
          where: { id: s.id },
          data: { status: action === 'confirm' ? 'ACCEPTED' : 'DISPUTED', entryId, reason: v.reason },
        });
      }
      await tx.bill.update({ where: { id: bid }, data: { status, version: { increment: 1 } } });
      if (payer.userId && payer.userId !== uid)
        await inform(tx, payer.userId, 'share:' + s.id + action, { billId: bid, action });
      return bid;
    });
    ok(res, present(await get(db, uid, bid)));
  });
export default r;

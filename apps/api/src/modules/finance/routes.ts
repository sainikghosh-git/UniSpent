import { Router } from 'express';
import { z } from 'zod';
import { randomUUID } from 'node:crypto';
import { prisma as db } from '../../config/prisma';
import {
  check,
  day,
  date,
  found,
  id,
  version,
  label,
  amount,
  note,
  expected,
  activeWallet,
  write,
  list,
  ok,
  range,
  json,
  sum,
} from './core';
import {
  walletInput,
  open,
  balance,
  journal,
  account,
  input,
  post,
  revise,
  refundCap,
  effective,
} from './ledger';
import type { Transaction } from '@prisma/client';
const r = Router();
async function wallet(userId: string, wid: string, history = false) {
  const w = found(await db.wallet.findFirst({ where: { id: wid, userId } }));
  const { accountId, userId: _, ...fields } = w;
  void _;
  const rows = history
    ? await db.ledgerPosting.findMany({
        where: { accountId, ownerId: userId },
        include: { entry: true },
        orderBy: { entry: { occurredAt: 'desc' } },
      })
    : undefined;
  const balancePaise = rows ? sum(rows.map((x) => x.signedPaise)) : await balance(db, userId, accountId);
  return {
    ...fields,
    balancePaise,
    negative: balancePaise < 0n,
    history: rows?.map((x) => ({
      entryId: x.entryId,
      deltaPaise: x.signedPaise,
      effectiveDate: day(x.entry.effectiveDate),
      event: x.entry.eventType,
      sourceId: x.entry.sourceId,
      reversalOf: x.entry.reversalOf,
    })),
  };
}
r.get('/wallets', async (req, res) => {
  const userId = req.user!.id;
  const rows = await db.wallet.findMany({ where: { userId }, orderBy: { id: 'asc' } });
  const totals = await db.ledgerPosting.groupBy({
    by: ['accountId'],
    where: { ownerId: userId },
    _sum: { signedPaise: true },
  });
  list(
    req,
    res,
    rows.map(({ accountId, userId: _, ...w }) => ({
      ...w,
      balancePaise: totals.find((t) => t.accountId === accountId)?._sum.signedPaise ?? 0n,
    })),
  );
});
r.get('/wallets/:id', async (req, res) => {
  ok(res, await wallet(req.user!.id, id.parse(req.params.id), true));
});
r.post('/wallets', async (req, res) => {
  const v = walletInput.parse(req.body);
  ok(res, await wallet(req.user!.id, await write(req, v, (tx, a) => open(tx, a, v))), 201);
});
for (const archive of [false, true]) {
  r[archive ? 'post' : 'patch']('/wallets/:id' + (archive ? '/archive' : ''), async (req, res) => {
    const wid = id.parse(req.params.id);
    const v = expected
      .extend({ name: label.optional(), includeInBudget: z.boolean().optional() })
      .parse(req.body);
    if (archive) expected.parse(req.body);
    await write(req, v, async (tx, { uid }) => {
      const w = await activeWallet(tx, uid, wid);
      check(v.expectedVersion === w.version);
      if (archive) {
        check((await balance(tx, uid, w.accountId)) === 0n, 'NONZERO_BALANCE');
        const reserves = await tx.savingsContribution.findMany({ where: { ownerId: uid, walletId: wid } });
        check(
          sum(reserves.map((x) => (x.action === 'RESERVE' ? x.amountPaise : -x.amountPaise))) === 0n,
          'RESERVED_FUNDS',
        );
        check(
          !(await tx.recurringRule.count({
            where: { ownerId: uid, walletId: wid, status: { not: 'CANCELLED' } },
          })),
          'ACTIVE_RULE',
        );
      }
      await tx.wallet.update({
        where: { id: wid, userId: uid },
        data: {
          name: v.name,
          includeInBudget: v.includeInBudget,
          status: archive ? 'ARCHIVED' : undefined,
          version: { increment: 1 },
        },
      });
      return wid;
    });
    ok(res, await wallet(req.user!.id, wid));
  });
}
export function present(t: Transaction & { receipt?: { id: string } | null }) {
  const { ownerId: _, type, method, effectiveDate, status, receipt, ...rest } = t;
  void _;
  return Object.fromEntries(
    Object.entries({
      ...rest,
      kind: type,
      paymentMethod: method,
      effectiveDate: day(effectiveDate),
      status: status === 'ACTIVE' ? 'POSTED' : status,
      receiptId: receipt?.id,
    }).filter(([, v]) => v != null),
  ) as { id: string };
}
async function detail(ownerId: string, tid: string) {
  const t = found(
    await db.transaction.findFirst({
      where: { ownerId, id: tid },
      include: {
        receipt: { select: { id: true } },
        revisions: {
          select: {
            version: true,
            reason: true,
            createdAt: true,
            priorEntryId: true,
            replacementEntryId: true,
          },
        },
      },
    }),
  );
  return {
    ...present(t),
    isAllowance:
      t.type === 'INCOME' &&
      !!t.activeEntryId &&
      (await db.ledgerEntry.findUniqueOrThrow({ where: { id: t.activeEntryId, ownerId } })).eventType ===
        'ALLOWANCE',
  };
}
export const filters = z.strictObject({
  startDate: date.optional(),
  endExclusive: date.optional(),
  categoryId: id.optional(),
  walletId: id.optional(),
  kind: z
    .enum(['INCOME', 'EXPENSE', 'TRANSFER', 'REFUND', 'ADJUSTMENT', 'SHARED_EXPENSE', 'SETTLEMENT'])
    .optional(),
  paymentMethod: input.shape.paymentMethod.optional(),
  search: note.optional(),
  sort: z.enum(['asc', 'desc']).default('desc'),
  cursor: id.optional(),
  limit: z.coerce.number().int().positive().max(100).default(25),
  includeReversed: z.enum(['true', 'false']).optional(),
});
export function transactionWhere(ownerId: string, q: z.infer<typeof filters>) {
  range(q);
  const contains = { contains: q.search, mode: 'insensitive' as const };
  return {
    ownerId,
    type: q.kind,
    method: q.paymentMethod,
    categoryId: q.categoryId,
    status: q.includeReversed === 'true' ? undefined : ('ACTIVE' as const),
    effectiveDate: {
      gte: q.startDate ? new Date(q.startDate) : undefined,
      lt: q.endExclusive ? new Date(q.endExclusive) : undefined,
    },
    AND: [
      q.walletId ? { OR: [{ walletId: q.walletId }, { destinationWalletId: q.walletId }] } : {},
      q.search ? { OR: [{ merchant: contains }, { description: contains }, { notes: contains }] } : {},
    ],
  };
}
r.get('/transactions', async (req, res) => {
  const q = filters.parse(req.query),
    where = transactionWhere(req.user!.id, q);
  if (q.cursor) found(await db.transaction.findFirst({ where: { ...where, id: q.cursor } }));
  const rows = await db.transaction.findMany({
    where,
    orderBy: [{ effectiveDate: q.sort }, { id: q.sort }],
    take: q.limit + 1,
    cursor: q.cursor ? { id: q.cursor } : undefined,
    skip: q.cursor ? 1 : 0,
    include: { receipt: { select: { id: true } } },
  });
  const data = rows.slice(0, q.limit).map(present),
    hasMore = rows.length > q.limit;
  res.json({ success: true, data, pagination: { hasMore, nextCursor: hasMore ? data.at(-1)?.id : null } });
});
r.get('/transactions/:id', async (req, res) => {
  ok(res, await detail(req.user!.id, id.parse(req.params.id)));
});
r.post('/transactions', async (req, res) => {
  const v = input.parse(req.body);
  ok(res, await detail(req.user!.id, await write(req, v, (tx, a) => post(tx, a, v))), 201);
});
for (const edit of [true, false])
  r[edit ? 'patch' : 'delete']('/transactions/:id', async (req, res) => {
    const tid = id.parse(req.params.id);
    const v = edit
      ? input.omit({ receiptId: true }).partial().extend({ expectedVersion: version }).parse(req.body)
      : expected.extend({ reason: note.min(1) }).parse(req.body);
    const { expectedVersion, ...fields } = v;
    const result = await write(req, v, (tx, a) =>
      'reason' in fields
        ? revise(tx, a, tid, expectedVersion, fields.reason)
        : revise(tx, a, tid, expectedVersion, 'EDIT', fields),
    );
    ok(res, await detail(req.user!.id, result));
  });
const movement = z.strictObject({ amountPaise: amount, effectiveDate: date, description: note.optional() });
for (const path of ['/transfers', '/transactions/:id/refunds', '/wallets/:id/adjust']) {
  r.post(path, async (req, res) => {
    const v =
      path === '/transfers'
        ? movement.extend({ fromWalletId: id, toWalletId: id }).parse(req.body)
        : path.includes('adjust')
          ? z
              .strictObject({
                deltaPaise: z.string().regex(/^-?[1-9]\d{0,14}$/),
                reason: note.min(1),
                effectiveDate: date,
                confirmNegative: z.boolean().optional(),
              })
              .parse(req.body)
          : movement.extend({ walletId: id }).parse(req.body);
    const tid = await write(req, v, async (tx, a) => {
      effective(v.effectiveDate, a.now);
      const ownerId = a.uid,
        txId = randomUUID(),
        effectiveDate = new Date(v.effectiveDate);
      const w = await activeWallet(
        tx,
        ownerId,
        'deltaPaise' in v ? id.parse(req.params.id) : 'walletId' in v ? v.walletId : v.fromWalletId,
      );
      let type: 'ADJUSTMENT' | 'TRANSFER' | 'REFUND',
        other: string,
        delta: bigint,
        refundOf: string | undefined,
        categoryId: string | undefined,
        destinationWalletId: string | undefined;
      if ('deltaPaise' in v) {
        type = 'ADJUSTMENT';
        delta = BigInt(v.deltaPaise);
        other = await account(tx, ownerId, 'EQUITY', 'OPENING', 'adjustment');
        if (!v.confirmNegative)
          check((await balance(tx, ownerId, w.accountId)) + delta >= 0n, 'CONFIRM_NEGATIVE');
      } else if ('walletId' in v) {
        const original = found(
          await tx.transaction.findFirst({
            where: { ownerId, id: id.parse(req.params.id), status: 'ACTIVE', type: 'EXPENSE' },
            include: { refunds: { where: { status: 'ACTIVE' } } },
          }),
        );
        check(original.effectiveDate <= effectiveDate && original.source !== 'SPLIT');
        delta = BigInt(v.amountPaise);
        type = 'REFUND';
        categoryId = original.categoryId ?? undefined;
        refundOf = original.id;
        refundCap(original.amountPaise, sum(original.refunds.map((t) => t.amountPaise)), delta);
        other = await account(tx, ownerId, 'EXPENSE', 'CATEGORY', categoryId);
      } else {
        type = 'TRANSFER';
        delta = -BigInt(v.amountPaise);
        destinationWalletId = v.toWalletId;
        check(w.id !== destinationWalletId, 'SAME_WALLET');
        other = (await activeWallet(tx, ownerId, destinationWalletId)).accountId;
        check((await balance(tx, ownerId, w.accountId)) + delta >= 0n, 'INSUFFICIENT_FUNDS');
      }
      const activeEntryId = await journal(
        tx,
        ownerId,
        type,
        txId,
        effectiveDate,
        [
          [w.accountId, delta],
          [other, -delta],
        ],
        w.id,
        categoryId,
      );
      await tx.transaction.create({
        data: {
          id: txId,
          ownerId,
          walletId: w.id,
          type,
          amountPaise: delta < 0n ? -delta : delta,
          method: 'OTHER',
          effectiveDate,
          description: 'reason' in v ? v.reason : v.description,
          version: 1,
          activeEntryId,
          refundOf,
          categoryId,
          destinationWalletId,
        },
      });
      return txId;
    });
    ok(res, await detail(req.user!.id, tid), 201);
  });
}
r.post('/favorites', async (req, res) => {
  const v = z.strictObject({ label, transaction: input.omit({ receiptId: true }) }).parse(req.body);
  const fid = await write(req, v, async (tx, a) => {
    const t = v.transaction;
    await activeWallet(tx, a.uid, t.walletId);
    if (t.categoryId)
      found(
        await tx.category.findFirst({
          where: { userId: a.uid, id: t.categoryId, kind: t.kind, archivedAt: null },
        }),
      );
    return (
      await tx.favorite.create({
        data: {
          ownerId: a.uid,
          label: v.label,
          kind: t.kind,
          walletId: t.walletId,
          categoryId: t.categoryId,
          amountPaise: BigInt(t.amountPaise),
          method: t.paymentMethod,
          template: json(t),
        },
      })
    ).id;
  });
  ok(res, { id: fid, version: 1, ...v }, 201);
});
r.get('/favorites', async (req, res) => {
  list(
    req,
    res,
    (await db.favorite.findMany({ where: { ownerId: req.user!.id }, orderBy: { id: 'asc' } })).map((x) => ({
      id: x.id,
      label: x.label,
      transaction: x.template,
      version: 1,
    })),
  );
});
r.delete('/favorites/:id', async (req, res) => {
  const fid = id.parse(req.params.id);
  await write(req, {}, async (tx, a) => {
    found(await tx.favorite.findFirst({ where: { ownerId: a.uid, id: fid } }));
    await tx.favorite.delete({ where: { id: fid, ownerId: a.uid } });
    return fid;
  });
  ok(res, { id: fid, status: 'DELETED' });
});
export default r;

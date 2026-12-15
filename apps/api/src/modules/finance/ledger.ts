import { randomUUID } from 'node:crypto';
import type { LedgerAccountType, LedgerAccountPurpose, TransactionSource, Transaction } from '@prisma/client';
import { z } from 'zod';
import {
  type DB,
  type Actor,
  id,
  amount,
  day,
  date,
  label,
  note,
  unsigned,
  check,
  found,
  activeWallet,
  authorizeCategory,
  sum,
  notice,
  json,
} from './core';
export const walletInput = z.strictObject({
  name: label,
  kind: z.enum(['CASH', 'BANK', 'STORED_VALUE']),
  openingBalancePaise: unsigned,
  effectiveDate: date,
  includeInBudget: z.boolean().default(true),
});
export const input = z.strictObject({
  isAllowance: z.boolean().optional(),
  kind: z.enum(['EXPENSE', 'INCOME']),
  walletId: id,
  categoryId: id.optional(),
  amountPaise: amount,
  effectiveDate: date,
  description: note.optional(),
  paymentMethod: z.enum(['CASH', 'UPI', 'CARD', 'BANK_TRANSFER', 'OTHER']),
  receiptId: id.optional(),
  merchant: label.optional(),
  notes: note.optional(),
});
export type Line = [string, bigint];
export function balanced(lines: Line[]) {
  check(
    new Set(lines.map((x) => x[0])).size >= 2 &&
      lines.every((x) => x[1] !== 0n) &&
      sum(lines.map((x) => x[1])) === 0n,
    'INVALID_JOURNAL',
  );
}
export async function balance(db: DB, ownerId: string, accountId: string) {
  return (
    (await db.ledgerPosting.aggregate({ where: { ownerId, accountId }, _sum: { signedPaise: true } }))._sum
      .signedPaise ?? 0n
  );
}
export async function account(
  db: DB,
  ownerId: string,
  type: LedgerAccountType,
  purpose: LedgerAccountPurpose,
  referenceId = 'general',
) {
  const data = { ownerId, type, purpose, referenceId };
  return (
    await db.ledgerAccount.upsert({
      where: { ownerId_type_purpose_referenceId: data },
      create: data,
      update: {},
    })
  ).id;
}
export async function journal(
  db: DB,
  ownerId: string,
  eventType: string,
  sourceId: string,
  effectiveDate: Date,
  lines: Line[],
  walletId?: string,
  categoryId?: string,
  reversalOf?: string,
) {
  balanced(lines);
  return (
    await db.ledgerEntry.create({
      data: {
        ownerId,
        eventType,
        sourceId,
        effectiveDate,
        walletId,
        categoryId,
        reversalOf,
        postings: {
          createMany: {
            data: lines.map(([accountId, signedPaise]) => ({ accountId, ownerId, signedPaise })),
          },
        },
      },
    })
  ).id;
}
export async function reverseEntry(db: DB, ownerId: string, id: string) {
  const e = found(await db.ledgerEntry.findFirst({ where: { id, ownerId }, include: { postings: true } }));
  check(!e.reversalOf, 'ALREADY_REVERSED');
  return journal(
    db,
    ownerId,
    'REVERSAL',
    e.sourceId ?? id,
    e.effectiveDate,
    e.postings.map((p) => [p.accountId, -p.signedPaise]),
    e.walletId ?? undefined,
    e.categoryId ?? undefined,
    e.id,
  );
}
export async function open(db: DB, a: Actor, v: z.infer<typeof walletInput>) {
  check(v.effectiveDate <= a.now, 'FUTURE_DATE', 422);
  const { openingBalancePaise, effectiveDate, ...fields } = v,
    walletId = randomUUID();
  const accountId = await account(db, a.uid, 'ASSET', 'WALLET', walletId);
  await db.wallet.create({ data: { ...fields, id: walletId, accountId, userId: a.uid } });
  const n = BigInt(openingBalancePaise);
  if (n)
    await journal(
      db,
      a.uid,
      'OPENING',
      walletId,
      new Date(effectiveDate),
      [
        [accountId, n],
        [await account(db, a.uid, 'EQUITY', 'OPENING'), -n],
      ],
      walletId,
    );
  return walletId;
}
export function refundCap(total: bigint, prior: bigint, n: bigint) {
  check(n > 0n && prior + n <= total, 'REFUND_CAP_EXCEEDED');
}
export function effective(d: string, now: string, start?: string, end?: string) {
  check(d <= now && (!start || d >= start) && (!end || d < end), 'OUTSIDE_POSTING_PERIOD', 422);
}
export async function post(
  db: DB,
  a: Actor,
  v: z.infer<typeof input>,
  source: TransactionSource = 'MANUAL',
  prior?: Transaction,
) {
  const { uid } = a;
  const cycle = await db.allowanceCycle.findFirst({ where: { ownerId: uid, status: 'ACTIVE' } });
  effective(
    v.effectiveDate,
    a.now,
    (cycle && day(cycle.startDate)) || undefined,
    (cycle && day(cycle.endExclusive)) || undefined,
  );
  const w = await activeWallet(db, uid, v.walletId);
  await authorizeCategory(db, uid, v.categoryId, v.kind);
  const n = BigInt(v.amountPaise),
    delta = v.kind === 'EXPENSE' ? -n : n;
  if (delta < 0n) check((await balance(db, uid, w.accountId)) >= n, 'INSUFFICIENT_FUNDS');
  check(!v.isAllowance || v.kind === 'INCOME', 'ALLOWANCE_REQUIRES_INCOME', 422);
  const category = await account(
    db,
    uid,
    v.kind,
    v.isAllowance ? 'ALLOWANCE_INCOME' : 'CATEGORY',
    v.categoryId,
  );
  const txId = prior?.id ?? randomUUID(),
    effectiveDate = new Date(v.effectiveDate);
  const activeEntryId = await journal(
    db,
    uid,
    v.isAllowance ? 'ALLOWANCE' : v.kind,
    txId,
    effectiveDate,
    [
      [w.accountId, delta],
      [category, -delta],
    ],
    w.id,
    v.categoryId,
  );
  const fields = {
    type: v.kind,
    ownerId: uid,
    amountPaise: n,
    effectiveDate,
    walletId: w.id,
    categoryId: v.categoryId ?? null,
    method: v.paymentMethod,
    description: v.description,
    merchant: v.merchant,
    notes: v.notes,
    source,
    activeEntryId,
  };
  if (prior)
    await db.transaction.update({
      where: { id: txId, ownerId: uid },
      data: { ...fields, version: { increment: 1 } },
    });
  else await db.transaction.create({ data: { id: txId, ...fields, version: 1 } });
  if (
    v.isAllowance &&
    !prior &&
    (await db.preference.findUnique({ where: { userId: uid } }))?.notifyAllowance
  )
    await notice(db, uid, 'ALLOWANCE_RECEIVED', 'allowance:' + txId, { transactionId: txId });
  if (v.receiptId) {
    const link = await db.receipt.updateMany({
      where: {
        id: v.receiptId,
        ownerId: uid,
        status: 'CONFIRMED',
        transactionId: null,
        deleteAfter: { gt: new Date() },
      },
      data: { transactionId: txId, deleteAfter: null },
    });
    check(link.count, 'RECEIPT_UNAVAILABLE');
  }
  return txId;
}
export async function revise(
  db: DB,
  a: Actor,
  txId: string,
  expectedVersion: number,
  reason: string,
  patch?: Partial<z.infer<typeof input>>,
) {
  const ownerId = a.uid;
  const old = found(
    await db.transaction.findFirst({
      where: { id: txId, ownerId },
      include: { refunds: { where: { status: 'ACTIVE' } } },
    }),
  );
  check(
    old.version === expectedVersion &&
      old.status === 'ACTIVE' &&
      old.activeEntryId &&
      old.source !== 'SPLIT' &&
      old.source !== 'RECURRING' &&
      !old.refunds.length,
    'REVISION_CONFLICT',
  );
  const w = await activeWallet(db, ownerId, old.walletId);
  const dest = old.destinationWalletId ? await activeWallet(db, ownerId, old.destinationWalletId) : null;
  const reversal = await reverseEntry(db, ownerId, old.activeEntryId);
  if (patch) {
    check(old.type === 'INCOME' || old.type === 'EXPENSE');
    await post(
      db,
      a,
      input.parse({
        kind: old.type,
        isAllowance:
          patch.kind === 'EXPENSE'
            ? false
            : (await db.ledgerEntry.findUniqueOrThrow({ where: { id: old.activeEntryId, ownerId } }))
                .eventType === 'ALLOWANCE',
        amountPaise: String(old.amountPaise),
        walletId: w.id,
        categoryId: old.categoryId ?? undefined,
        effectiveDate: day(old.effectiveDate),
        description: old.description ?? undefined,
        merchant: old.merchant ?? undefined,
        notes: old.notes ?? undefined,
        paymentMethod: old.method,
        ...patch,
      }),
      old.source,
      old,
    );
  } else
    await db.transaction.update({
      where: { id: txId, ownerId },
      data: { status: 'REVERSED', version: { increment: 1 } },
    });
  for (const wallet of [w, dest])
    if (wallet) check((await balance(db, ownerId, wallet.accountId)) >= 0n, 'INSUFFICIENT_FUNDS');
  await db.transactionRevision.create({
    data: {
      transactionId: txId,
      ownerId,
      version: old.version,
      priorEntryId: old.activeEntryId,
      replacementEntryId: patch
        ? (await db.transaction.findUniqueOrThrow({ where: { id: txId } })).activeEntryId
        : reversal,
      reason,
      snapshot: json(old),
    },
  });
  return txId;
}

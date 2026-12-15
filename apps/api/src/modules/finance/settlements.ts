import { Router } from 'express';
import type { Settlement } from '@prisma/client';
import { z } from 'zod';
import { prisma as db } from '../../config/prisma';
import {
  type DB,
  activeWallet,
  check,
  date,
  day,
  found,
  id,
  amount,
  note,
  expected,
  write,
  list,
  ok,
  sum,
  notice,
} from './core';
import { group } from './social';
import { allocation } from './math';
import { account, balance, journal, reverseEntry, effective } from './ledger';
const allocations = z
  .array(z.strictObject({ obligationId: id, amountPaise: amount }))
  .min(1)
  .max(100);
const input = z.strictObject({
  groupId: id,
  payerMemberId: id,
  receiverMemberId: id,
  amountPaise: amount,
  effectiveDate: date,
  walletId: id,
  allocations: allocations.optional(),
});
function visible(uid: string) {
  return { OR: [{ senderId: uid }, { recipientId: uid }] };
}
function present(s: Settlement) {
  return {
    id: s.id,
    groupId: s.groupId,
    payerMemberId: s.payerMemberId,
    receiverMemberId: s.receiverMemberId,
    amountPaise: s.amountPaise,
    effectiveDate: day(s.effectiveDate),
    status: s.status,
    version: s.version,
    allocations: s.allocations,
  };
}
async function detail(tx: DB, uid: string, sid: string) {
  return found(await tx.settlement.findFirst({ where: { id: sid, ...visible(uid) } }));
}
const r = Router();
r.get('/settlements', async (req, res) => {
  const { groupId } = z.object({ groupId: id.optional() }).parse(req.query);
  list(
    req,
    res,
    (
      await db.settlement.findMany({ where: { ...visible(req.user!.id), groupId }, orderBy: { id: 'asc' } })
    ).map(present),
  );
});
r.post('/settlements', async (req, res) => {
  const v = input.parse(req.body),
    uid = req.user!.id;
  const sid = await write(req, v, async (tx, a) => {
    const g = await group(tx, uid, v.groupId);
    effective(v.effectiveDate, a.now);
    const payer = found(g.members.find((m) => m.id === v.payerMemberId && m.userId === uid));
    const recipientId = found(g.members.find((m) => m.id === v.receiverMemberId && m.userId !== uid)?.userId);
    const w = await activeWallet(tx, uid, v.walletId),
      total = BigInt(v.amountPaise);
    check((await balance(tx, uid, w.accountId)) >= total, 'INSUFFICIENT_FUNDS');
    const shares = await tx.share.findMany({
      where: {
        memberId: payer.id,
        status: 'ACCEPTED',
        bill: {
          groupId: g.id,
          payerMemberId: v.receiverMemberId,
          status: 'ACTIVE',
          effectiveDate: { lte: new Date(v.effectiveDate) },
        },
      },
      orderBy: [{ bill: { effectiveDate: 'asc' } }, { id: 'asc' }],
    });
    const pending = await tx.settlement.findMany({
      where: { groupId: g.id, senderId: uid, recipientId, status: 'PENDING' },
    });
    const held = pending.flatMap((p) => allocations.parse(p.allocations));
    let remaining = total;
    const parts = [];
    for (const s of shares) {
      const due =
        s.amountPaise -
        s.paid -
        sum(held.filter((x) => x.obligationId === s.id).map((x) => BigInt(x.amountPaise)));
      const n = v.allocations
        ? BigInt(v.allocations.find((p) => p.obligationId === s.id)?.amountPaise ?? 0)
        : due < remaining
          ? due
          : remaining;
      if (n === 0n) continue;
      allocation(due, n);
      remaining = allocation(remaining, n);
      parts.push({ obligationId: s.id, amountPaise: String(n) });
    }
    check(!remaining && (!v.allocations || parts.length === v.allocations.length), 'SETTLEMENT_OVERPAY');
    const s = await tx.settlement.create({
      data: {
        ...v,
        amountPaise: total,
        effectiveDate: new Date(v.effectiveDate),
        senderId: uid,
        recipientId,
        allocations: allocations.parse(parts),
      },
    });
    await alertUser(tx, recipientId, s.id, s.version, false);
    return s.id;
  });
  ok(res, present(await detail(db, uid, sid)), 201);
});
async function alertUser(tx: DB, ownerId: string, settlementId: string, version: number, sent: boolean) {
  if ((await tx.preference.findUnique({ where: { userId: ownerId } }))?.notifyGroups)
    await notice(
      tx,
      ownerId,
      sent ? 'SETTLEMENT_SENT' : 'SETTLEMENT_RECEIVED',
      'settle:' + settlementId + ':' + version,
      { settlementId },
    );
}
async function record(tx: DB, s: Settlement, walletId: string, sending: boolean) {
  const ownerId = sending ? s.senderId : s.recipientId,
    w = await activeWallet(tx, ownerId, walletId);
  const n = sending ? -s.amountPaise : s.amountPaise;
  if (sending) check((await balance(tx, ownerId, w.accountId)) >= -n, 'INSUFFICIENT_FUNDS');
  const acct = await account(
    tx,
    ownerId,
    sending ? 'LIABILITY' : 'ASSET',
    sending ? 'SPLIT_PAYABLE' : 'SPLIT_RECEIVABLE',
    s.groupId,
  );
  const activeEntryId = await journal(
    tx,
    ownerId,
    'SETTLEMENT',
    s.id,
    s.effectiveDate,
    [
      [w.accountId, n],
      [acct, -n],
    ],
    w.id,
  );
  await tx.transaction.create({
    data: {
      ownerId,
      type: 'SETTLEMENT',
      source: 'SPLIT',
      walletId,
      amountPaise: s.amountPaise,
      effectiveDate: s.effectiveDate,
      activeEntryId,
      method: 'OTHER',
      version: 1,
    },
  });
  return activeEntryId;
}
for (const confirm of [true, false])
  r.post('/settlements/:id/' + (confirm ? 'confirm' : 'reverse'), async (req, res) => {
    const v = expected
      .extend({
        walletId: confirm ? id : z.never().optional(),
        reason: confirm ? z.never().optional() : note.min(1),
      })
      .parse(req.body);
    const uid = req.user!.id,
      sid = id.parse(req.params.id);
    await write(req, v, async (tx) => {
      const prior = await detail(tx, uid, sid);
      await group(tx, uid, prior.groupId);
      const s = await detail(tx, uid, sid);
      check(s.version === v.expectedVersion);
      const other = uid === s.senderId ? s.recipientId : s.senderId;
      let status = 'REVERSED',
        senderEntry,
        receiverEntry;
      if (confirm || s.status === 'REVERSING') {
        if (confirm) check(s.status === 'PENDING' && uid === s.recipientId, 'NOT_RECIPIENT', 403);
        else check(s.reverseRequester !== uid, 'COUNTERPARTY_REQUIRED', 403);
        const locked = await tx.$queryRaw<
          { id: string }[]
        >`SELECT id FROM unispent."Profile" WHERE id=${other} AND status='ACTIVE' FOR UPDATE`;
        check(locked.length);
        for (const part of allocations.parse(s.allocations)) {
          const share = found(
            await tx.share.findFirst({
              where: {
                id: part.obligationId,
                status: 'ACCEPTED',
                memberId: s.payerMemberId,
                bill: { groupId: s.groupId, payerMemberId: s.receiverMemberId, status: 'ACTIVE' },
              },
            }),
          );
          const n = BigInt(part.amountPaise);
          allocation(confirm ? share.amountPaise - share.paid : share.paid, n);
          await tx.share.update({ where: { id: share.id }, data: { paid: { increment: confirm ? n : -n } } });
        }
        if (confirm) {
          senderEntry = await record(tx, s, s.walletId, true);
          receiverEntry = await record(tx, s, found(v.walletId), false);
          status = 'CONFIRMED';
        } else {
          const w = await activeWallet(tx, s.recipientId, found(s.receivedWalletId));
          await activeWallet(tx, s.senderId, s.walletId);
          check((await balance(tx, s.recipientId, w.accountId)) >= s.amountPaise, 'INSUFFICIENT_FUNDS');
          for (const [ownerId, entry] of [
            [s.senderId, s.senderEntry],
            [s.recipientId, s.receiverEntry],
          ] as const) {
            await reverseEntry(tx, ownerId, found(entry));
            await tx.transaction.update({
              where: { activeEntryId: found(entry), ownerId },
              data: { status: 'REVERSED', version: { increment: 1 } },
            });
          }
        }
      } else if (s.status === 'CONFIRMED') status = 'REVERSING';
      else check(s.status === 'PENDING');
      await tx.settlement.update({
        where: { id: s.id },
        data: {
          status,
          senderEntry,
          receiverEntry,
          receivedWalletId: v.walletId,
          reverseRequester: confirm ? undefined : uid,
          version: { increment: 1 },
        },
      });
      await alertUser(tx, other, s.id, s.version + 1, other === s.senderId);
      return sid;
    });
    ok(res, present(await detail(db, uid, sid)));
  });
export default r;

import { Router } from 'express';
import { z } from 'zod';
import type { RecurringOccurrence, RecurringRule } from '@prisma/client';
import { prisma as db } from '../../config/prisma';
import {
  range,
  check,
  activeWallet,
  found,
  write,
  day,
  date,
  id,
  amount,
  version,
  label,
  list,
  notice,
  ok,
  expected,
  today,
  authorizeCategory,
  type DB,
  plus,
} from './core';
import { post } from './ledger';
import { advance } from './math';
const rule = z.strictObject({
  kind: z.enum(['EXPENSE', 'INCOME']),
  walletId: id,
  categoryId: id.optional(),
  amountPaise: amount,
  label,
  cadence: z.enum(['WEEKLY', 'MONTHLY', 'YEARLY', 'CUSTOM_DAYS']),
  intervalDays: z.int().min(1).max(366).optional(),
  anchorDate: date,
  timezone: z
    .string()
    .max(80)
    .refine((v) => {
      try {
        today(v);
        return true;
      } catch {
        return false;
      }
    }),
  autoPost: z.literal(false).optional(),
});
function view(r: RecurringRule) {
  return {
    ...r,
    kind: r.type,
    cadence: r.cadence === 'CUSTOM' ? 'CUSTOM_DAYS' : r.cadence,
    anchorDate: day(r.anchorDate),
    nextDueDate: day(r.nextDue),
    autoPost: false,
    categoryId: r.categoryId ?? undefined,
    intervalDays: r.intervalDays ?? undefined,
  };
}
export function dates(r: RecurringRule, end: string) {
  const out: string[] = [];
  if (r.status !== 'ACTIVE') return out;
  for (let d = day(r.nextDue); d < end; d = advance(day(r.anchorDate), d, r.cadence, r.intervalDays)) {
    check(out.length < 4000, 'SCHEDULE_RANGE_TOO_LARGE');
    out.push(d);
  }
  return out;
}
export async function generate(tx: DB, ownerId: string, end: string) {
  const prefs = found(await tx.preference.findUnique({ where: { userId: ownerId } }));
  const rules = await tx.recurringRule.findMany({ where: { ownerId, status: 'ACTIVE' } });
  for (const r of rules) {
    const due = dates(r, end);
    if (!due.length) continue;
    await tx.recurringOccurrence.createMany({
      skipDuplicates: true,
      data: due.map((d) => ({ ruleId: r.id, ownerId, dueDate: new Date(d), scheduledPaise: r.amountPaise })),
    });
    const next = advance(day(r.anchorDate), due.at(-1)!, r.cadence, r.intervalDays);
    await tx.recurringRule.update({ where: { id: r.id, ownerId }, data: { nextDue: new Date(next) } });
  }
  const open = await tx.recurringOccurrence.findMany({
    where: { ownerId, status: 'PLANNED', rule: { status: 'ACTIVE' } },
    include: { rule: true },
  });
  for (const o of open)
    if (day(o.dueDate) <= today(o.rule.timezone)) {
      await tx.recurringOccurrence.update({ where: { id: o.id, ownerId }, data: { status: 'DUE' } });
      if (o.rule.type === 'EXPENSE' ? prefs.notifyBills : prefs.notifyAllowance)
        await notice(tx, ownerId, 'BILL_DUE', 'due:' + o.id, { occurrenceId: o.id, kind: o.rule.type });
    }
}
function occurrence(x: RecurringOccurrence) {
  return {
    id: x.id,
    ruleId: x.ruleId,
    amountPaise: x.scheduledPaise,
    status: x.status,
    dueDate: day(x.dueDate),
    transactionId: x.transactionId ?? undefined,
    version: x.version,
  };
}
const r = Router();
r.get('/recurring/occurrences', async (req, res) => {
  const q = range(req.query);
  const rows = await db.recurringOccurrence.findMany({
    where: {
      ownerId: req.user!.id,
      dueDate: {
        gte: q.startDate ? new Date(q.startDate) : undefined,
        lt: q.endExclusive ? new Date(q.endExclusive) : undefined,
      },
    },
    orderBy: [{ dueDate: 'asc' }, { id: 'asc' }],
  });
  list(req, res, rows.map(occurrence));
});
for (const skip of [true, false])
  r.post('/recurring/occurrences/:id/' + (skip ? 'skip' : 'confirm'), async (req, res) => {
    const oid = id.parse(req.params.id);
    const v = z
      .strictObject({
        isAllowance: z.boolean().optional(),
        paymentMethod: z.enum(['CASH', 'UPI', 'CARD', 'BANK_TRANSFER', 'OTHER']).default('OTHER'),
      })
      .parse(req.body ?? {});
    await write(req, v, async (tx, a) => {
      const o = found(
        await tx.recurringOccurrence.findFirst({
          where: { id: oid, ownerId: a.uid },
          include: { rule: true },
        }),
      );
      check(
        (o.rule.status === 'ACTIVE' && ['PLANNED', 'DUE'].includes(o.status)) ||
          (o.rule.status === 'PAUSED' && o.status === 'DUE'),
        'OCCURRENCE_CLOSED',
      );
      const t = o.rule;
      if (!skip) check(day(o.dueDate) <= today(t.timezone), 'NOT_DUE');
      const transactionId = skip
        ? null
        : await post(
            tx,
            a,
            {
              walletId: t.walletId,
              kind: t.type,
              categoryId: t.categoryId ?? undefined,
              amountPaise: String(o.scheduledPaise),
              effectiveDate: day(o.dueDate),
              description: t.label,
              paymentMethod: v.paymentMethod,
              isAllowance: v.isAllowance,
            },
            'RECURRING',
          );
      await tx.recurringOccurrence.update({
        where: { id: oid, ownerId: a.uid },
        data: { status: skip ? 'SKIPPED' : 'POSTED', transactionId, version: { increment: 1 } },
      });
      return oid;
    });
    ok(
      res,
      occurrence(
        await db.recurringOccurrence.findUniqueOrThrow({ where: { id: oid, ownerId: req.user!.id } }),
      ),
    );
  });
r.get('/recurring', async (req, res) => {
  list(
    req,
    res,
    (await db.recurringRule.findMany({ where: { ownerId: req.user!.id }, orderBy: { id: 'asc' } })).map(view),
  );
});
r.get('/recurring/:id', async (req, res) => {
  ok(
    res,
    view(
      found(
        await db.recurringRule.findFirst({ where: { id: id.parse(req.params.id), ownerId: req.user!.id } }),
      ),
    ),
  );
});
for (const action of ['create', 'patch', 'pause', 'resume', 'archive']) {
  const create = action === 'create';
  r[action === 'patch' ? 'patch' : 'post'](
    '/recurring' + (create ? '' : '/:id') + (['patch', 'create'].includes(action) ? '' : '/' + action),
    async (req, res) => {
      const ref = await write(req, req.body, async (tx, a) => {
        const ownerId = a.uid;
        const old = create
          ? null
          : found(await tx.recurringRule.findFirst({ where: { id: id.parse(req.params.id), ownerId } }));
        if (old)
          check(old.version === version.parse(req.body?.expectedVersion) && old.status !== 'CANCELLED');
        // Catch up a delayed scheduler before cancelling or replacing future dates.
        if (old?.status === 'ACTIVE' && (action === 'pause' || action === 'patch'))
          await generate(tx, ownerId, plus(today(old.timezone), 1));
        if (old && action !== 'patch') {
          expected.parse(req.body);
          const status = action === 'pause' ? 'PAUSED' : action === 'resume' ? 'ACTIVE' : 'CANCELLED';
          check(old.status !== status);
          await tx.recurringRule.update({
            where: { id: old.id, ownerId },
            data: { status, version: { increment: 1 } },
          });
          if (status !== 'ACTIVE')
            await tx.recurringOccurrence.updateMany({
              where: {
                ruleId: old.id,
                ownerId,
                status: { in: status === 'CANCELLED' ? ['DUE', 'PLANNED'] : ['PLANNED'] },
              },
              data: { status: 'CANCELLED' },
            });
          else {
            const now = today(old.timezone);
            await tx.recurringOccurrence.updateMany({
              where: { ruleId: old.id, ownerId, status: 'CANCELLED', dueDate: { gte: new Date(now) } },
              data: { status: 'PLANNED' },
            });
            let next = day(old.nextDue);
            while (next < now) next = advance(day(old.anchorDate), next, old.cadence, old.intervalDays);
            await tx.recurringRule.update({ where: { id: old.id }, data: { nextDue: new Date(next) } });
            await generate(tx, ownerId, plus(a.now, 33));
          }
          return old.id;
        }
        let v;
        if (old) {
          const changes = rule.partial().extend({ expectedVersion: version }).parse(req.body);
          const prev = view(old);
          v = rule.parse(
            Object.fromEntries(
              Object.keys(rule.shape).map((k) => [
                k,
                ({ ...prev, ...changes } as Record<string, unknown>)[k],
              ]),
            ),
          );
          check(
            !(await tx.recurringOccurrence.count({ where: { ownerId, ruleId: old.id, status: 'DUE' } })),
            'RESOLVE_DUE_FIRST',
          );
          await tx.recurringOccurrence.deleteMany({
            where: { ownerId, ruleId: old.id, status: { in: ['PLANNED', 'CANCELLED'] } },
          });
        } else v = rule.parse(req.body);
        await activeWallet(tx, ownerId, v.walletId);
        await authorizeCategory(tx, ownerId, v.categoryId, v.kind);
        check(v.cadence !== 'CUSTOM_DAYS' || v.intervalDays, 'INTERVAL_REQUIRED', 400);
        check(
          v.cadence === 'CUSTOM_DAYS' || !v.intervalDays || old?.cadence === 'CUSTOM',
          'INTERVAL_NOT_APPLICABLE',
          422,
        );
        const cadence = v.cadence === 'CUSTOM_DAYS' ? ('CUSTOM' as const) : v.cadence;
        let next = v.anchorDate;
        check(next >= plus(a.now, -3660), 'SCHEDULE_RANGE_TOO_LARGE', 422);
        if (old) while (next < a.now) next = advance(v.anchorDate, next, cadence, v.intervalDays);
        const data = {
          ownerId,
          type: v.kind,
          walletId: v.walletId,
          categoryId: v.categoryId,
          amountPaise: BigInt(v.amountPaise),
          label: v.label,
          cadence,
          intervalDays: cadence === 'CUSTOM' ? v.intervalDays : null,
          anchorDate: new Date(v.anchorDate),
          nextDue: new Date(next),
          timezone: v.timezone,
        };
        const result = old
          ? await tx.recurringRule.update({
              where: { id: old.id, ownerId },
              data: { ...data, version: { increment: 1 } },
            })
          : await tx.recurringRule.create({ data });
        await generate(tx, ownerId, plus(a.now, 33));
        return result.id;
      });
      ok(
        res,
        view(await db.recurringRule.findUniqueOrThrow({ where: { id: ref, ownerId: req.user!.id } })),
        create ? 201 : 200,
      );
    },
  );
}
export default r;

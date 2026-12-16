import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../../config/prisma';
import {
  actor,
  day,
  days,
  today,
  plus,
  range,
  check,
  found,
  sum,
  unsigned,
  ok,
  type DB,
  type Actor,
} from './core';
import { goals, budgets, signed, received } from './planning';
import { dates } from './recurring';
import { present } from './routes';
import { safe, forecast, compare } from './math';

export async function capacity(tx: DB, a: Actor, purchase = 0n) {
  const { uid: ownerId, now } = a;
  const c = await tx.allowanceCycle.findFirst({ where: { ownerId, status: 'ACTIVE' } });
  const end = c
    ? day(c.nextAllowanceDate && c.nextAllowanceDate < c.endExclusive ? c.nextAllowanceDate : c.endExclusive)
    : undefined;
  const n = end && c && day(c.startDate) <= now ? Math.max(0, days(now, end)) : 0;
  const wallets = await tx.wallet.findMany({
    where: { userId: ownerId, status: 'ACTIVE' },
    orderBy: { id: 'asc' },
  });
  const totals = await tx.ledgerPosting.groupBy({
    by: ['accountId'],
    where: { ownerId },
    _sum: { signedPaise: true },
  });
  const balances = new Map(totals.map((t) => [t.accountId, t._sum.signedPaise ?? 0n]));
  const reserves = await tx.savingsContribution.findMany({ where: { ownerId } });
  const distribution = wallets.map((w) => {
    const balancePaise = balances.get(w.accountId) ?? 0n,
      reservedPaise = sum(reserves.filter((x) => x.walletId === w.id).map(signed));
    return {
      walletId: w.id,
      name: w.name,
      includeInBudget: w.includeInBudget,
      balancePaise,
      reservedPaise,
      underfunded: reservedPaise > 0n && reservedPaise > balancePaise,
    };
  });
  const eligible = distribution.filter((x) => x.includeInBudget);
  const B = sum(eligible.map((x) => x.balancePaise)),
    S = sum(eligible.map((x) => x.reservedPaise));
  const shared = await tx.ledgerAccount.findMany({
    where: { ownerId, purpose: { in: ['SPLIT_RECEIVABLE', 'SPLIT_PAYABLE'] } },
  });
  const outstanding = shared.map((x) => ({
    groupId: x.referenceId,
    purpose: x.purpose,
    amountPaise: (balances.get(x.id) ?? 0n) * (x.type === 'LIABILITY' ? -1n : 1n),
  }));
  const O = sum(outstanding.filter((x) => x.purpose === 'SPLIT_PAYABLE').map((x) => x.amountPaise));
  const owedPaise = sum(
    outstanding.filter((x) => x.purpose === 'SPLIT_RECEIVABLE').map((x) => x.amountPaise),
  );
  const horizon = n ? end! : plus(now, 30);
  const rules = await tx.recurringRule.findMany({
    // Pausing stops future generation. An existing unpaid bill still reduces capacity.
    where: { ownerId, type: 'EXPENSE', status: { in: ['ACTIVE', 'PAUSED'] } },
    include: {
      occurrences: { where: { status: { in: ['DUE', 'PLANNED'] }, dueDate: { lt: new Date(horizon) } } },
    },
  });
  const upcoming = rules
    .flatMap((r) =>
      [
        ...r.occurrences.map((o) => ({ dueDate: day(o.dueDate), amountPaise: o.scheduledPaise })),
        ...dates(r, horizon).map((d) => ({ dueDate: d, amountPaise: r.amountPaise })),
      ].map((x) => ({ ...x, ruleId: r.id, label: r.label })),
    )
    .sort((x, y) => x.dueDate.localeCompare(y.dueDate));
  const F = n ? sum(upcoming.map((x) => x.amountPaise)) : 0n;
  const calc = (p: bigint) => ({
    ...safe(B, F, S, O, n, p),
    status: !c || day(c.startDate) > now ? 'NEEDS_SETUP' : n ? 'READY' : 'EXPIRED',
    asOfDate: now,
    endExclusive: end,
    daysRemaining: n,
    obligationsPaise: O,
  });
  return {
    safeToSpend: calc(0n),
    after: calc(purchase),
    distribution,
    owedPaise,
    owePaise: O,
    outstanding,
    upcoming,
    currentCycle: c
      ? {
          ...c,
          receivedPaise: await received(tx, ownerId, c),
          startDate: day(c.startDate),
          endExclusive: day(c.endExclusive),
          nextAllowanceDate: c.nextAllowanceDate ? day(c.nextAllowanceDate) : undefined,
        }
      : null,
  };
}
export async function summarize(
  tx: DB,
  ownerId: string,
  startDate: string,
  endExclusive: string,
  q: ReturnType<typeof range> = {},
) {
  const n = days(startDate, endExclusive);
  check(n >= 1 && n <= 3660, 'INVALID_RANGE', 400);
  const rows = await tx.ledgerPosting.findMany({
    where: {
      ownerId,
      account: { type: { in: ['EXPENSE', 'INCOME'] } },
      entry: {
        walletId: q.walletId,
        categoryId: q.categoryId,
        effectiveDate: { gte: new Date(startDate), lt: new Date(endExclusive) },
      },
    },
    select: {
      signedPaise: true,
      account: { select: { type: true } },
      entry: { select: { effectiveDate: true, eventType: true, categoryId: true, sourceId: true } },
    },
  });
  const labels = new Map(
    (await tx.category.findMany({ where: { userId: ownerId } })).map((c) => [c.id, c.label]),
  );
  const refunds = new Set(
    (
      await tx.transaction.findMany({
        where: {
          ownerId,
          type: 'REFUND',
          status: 'ACTIVE',
          effectiveDate: { gte: new Date(startDate), lt: new Date(endExclusive) },
        },
        select: { id: true },
      })
    ).map((x) => x.id),
  );
  const fixed = new Set(
    (
      await tx.transaction.findMany({
        where: {
          ownerId,
          OR: [{ source: 'RECURRING' }, { refundTransaction: { source: 'RECURRING' } }],
          effectiveDate: { gte: new Date(startDate), lt: new Date(endExclusive) },
        },
        select: { id: true },
      })
    ).map((t) => t.id),
  );
  const daily = Array.from({ length: n }, (_, i) => ({
    date: plus(startDate, i),
    amountPaise: 0n,
    incomePaise: 0n,
  }));
  const byCategory = new Map<string, bigint>();
  let expensePaise = 0n,
    incomePaise = 0n,
    refundPaise = 0n,
    discretionary = 0n;
  for (const { signedPaise: v, entry: e, account } of rows) {
    const point = daily[days(startDate, day(e.effectiveDate))]!;
    if (account.type === 'INCOME') {
      incomePaise -= v;
      point.incomePaise -= v;
      continue;
    }
    expensePaise += v;
    point.amountPaise += v;
    if (e.eventType === 'REFUND' && e.sourceId && refunds.has(e.sourceId)) refundPaise -= v;
    if (!fixed.has(e.sourceId ?? '')) discretionary += v;
    const key = e.categoryId ?? '';
    byCategory.set(key, (byCategory.get(key) ?? 0n) + v);
  }
  const categories = [...byCategory]
    .map(([key, amountPaise]) => ({
      categoryId: key || undefined,
      label: labels.get(key) ?? 'Uncategorized',
      amountPaise,
    }))
    .sort((a, b) => (a.amountPaise > b.amountPaise ? -1 : a.amountPaise === b.amountPaise ? 0 : 1));
  return {
    startDate,
    endExclusive,
    expensePaise,
    incomePaise,
    refundPaise,
    discretionary,
    categories,
    series: daily.map(({ date, amountPaise }) => ({ date, amountPaise })),
    daily,
  };
}
const r = Router();
for (const action of [
  'safe-to-spend',
  'forecast',
  'simulate',
  'overview',
  'trends',
  'calendar',
  'weekly-recap',
  'dashboard',
]) {
  const path =
    action === 'dashboard'
      ? '/dashboard/overview'
      : ['simulate', 'forecast', 'safe-to-spend'].includes(action)
        ? '/budgets/' + action
        : '/analytics/' + action;
  r[action === 'simulate' ? 'post' : 'get'](path, async (req, res) => {
    const ownerId = req.user!.id,
      q = range(req.query);
    const purchasePaise =
      action === 'simulate' ? z.strictObject({ purchasePaise: unsigned }).parse(req.body).purchasePaise : '0';
    const data = await prisma.$transaction(
      async (tx) => {
        const a = await actor(tx, ownerId),
          now = a.now;
        const cap = await capacity(tx, a, BigInt(purchasePaise)),
          s = cap.safeToSpend;
        if (action === 'safe-to-spend') return s;
        if (action === 'simulate') return { before: s, after: cap.after, purchasePaise };
        const profile = found(
          await tx.profile.findUnique({ where: { id: ownerId }, include: { preferences: true } }),
        );
        const observed = Math.max(
          0,
          Math.min(14, days(today(a.zone, profile.onboardingCompletedAt ?? profile.createdAt), now)),
        );
        const history = observed >= 7 ? await summarize(tx, ownerId, plus(now, -observed), now) : null;
        const pace = forecast(s.availablePaise, history?.discretionary ?? 0n, observed);
        const prediction = {
          status: s.status !== 'READY' ? 'NEEDS_SETUP' : pace.status === 'ESTIMATE' ? 'READY' : pace.status,
          observedDays: observed,
          lookbackDays: 14,
          averageDailyPaise: pace.pacePaise ?? undefined,
          estimatedDaysRemaining:
            pace.daysLeft === null || s.status !== 'READY' || pace.daysLeft > BigInt(Number.MAX_SAFE_INTEGER)
              ? null
              : Number(pace.daysLeft),
          assumptions: [
            'Completed local days including zeros',
            'Net discretionary spending continues at the observed rate',
            'Expected income excluded',
          ],
        };
        if (action === 'forecast') return prediction;
        if (q.walletId) found(await tx.wallet.findFirst({ where: { userId: ownerId, id: q.walletId } }));
        if (q.categoryId)
          found(await tx.category.findFirst({ where: { userId: ownerId, id: q.categoryId } }));
        const weekly = action === 'weekly-recap';
        const end = q.endExclusive ?? (weekly ? now : plus(now, 1)),
          start =
            q.startDate ??
            (weekly
              ? plus(end, -7)
              : cap.currentCycle && cap.currentCycle.startDate < end
                ? cap.currentCycle.startDate
                : plus(end, -30));
        const report = await summarize(tx, ownerId, start, end, q);
        const prev = await summarize(tx, ownerId, plus(start, -days(start, end)), start, q);
        const comparison = compare(report.expensePaise, prev.expensePaise);
        const overview = {
          ...report,
          comparison,
          averageDailyPaise: report.expensePaise / BigInt(days(start, end)),
          previous: {
            startDate: prev.startDate,
            endExclusive: prev.endExclusive,
            expensePaise: prev.expensePaise,
            incomePaise: prev.incomePaise,
          },
          privacyMode: profile.preferences?.privacyMode,
          largestCategory: report.categories.find((c) => c.amountPaise > 0n) ?? null,
        };
        if (!['dashboard', 'overview'].includes(action)) return overview;
        const recentTransactions = (
          await tx.transaction.findMany({
            where: {
              ownerId,
              status: 'ACTIVE',
              effectiveDate: { gte: new Date(start), lt: new Date(end) },
              walletId: q.walletId,
              categoryId: q.categoryId,
            },
            orderBy: [{ effectiveDate: 'desc' }, { createdAt: 'desc' }],
            take: 10,
          })
        ).map(present);
        const limits = (await budgets(tx, ownerId)).filter((b) => b.active);
        return {
          ...overview,
          ...cap,
          balancePaise: sum(cap.distribution.map((x) => x.balancePaise)),
          reservedPaise: sum(cap.distribution.map((x) => x.reservedPaise)),
          forecast: prediction,
          budgets: limits,
          alerts: limits.filter((b) => b.warning),
          savings: await goals(tx, ownerId),
          recentTransactions,
        };
      },
      { isolationLevel: 'RepeatableRead', timeout: 45000 },
    );
    ok(res, data);
  });
}
export default r;

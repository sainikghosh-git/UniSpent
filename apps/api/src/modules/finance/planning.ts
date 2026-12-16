import { Router } from 'express';
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { prisma as db } from '../../config/prisma';
import {
  type DB,
  type Actor,
  check,
  day,
  date,
  found,
  id,
  key,
  version,
  label,
  amount,
  unsigned,
  expected,
  activeWallet,
  authorizeCategory,
  write,
  list,
  ok,
  sum,
  notice,
} from './core';
import { store, signedUrl, validateMedia } from './storage';
import { uploadRateLimiter } from '../../middleware/rateLimiter';
import { balance } from './ledger';
import { carry, cycleDays, reserveFunds } from './math';
export const cycle = z.strictObject({
  startDate: date,
  endExclusive: date,
  nextAllowanceDate: date.optional(),
  expectedPaise: unsigned.optional(),
  cadence: z.enum(['WEEKLY', 'MONTHLY', 'CUSTOM', 'IRREGULAR']),
  carryover: z.boolean().default(false),
});
const budget = z.strictObject({
  cycleId: id,
  categoryId: id.optional(),
  limitPaise: unsigned,
  alertThresholdPercent: z.int().min(1).max(100).default(80),
});
const goal = z.strictObject({
  label,
  targetPaise: amount,
  targetDate: date.nullish(),
  priority: z.enum(['LOW', 'MEDIUM', 'HIGH']).nullish(),
  shoppingUrl: z
    .string()
    .max(2048)
    .refine((value) => {
      try {
        const url = new URL(value);
        return /^https:\/\//.test(value) && url.protocol === 'https:' && !url.username && !url.password;
      } catch {
        return false;
      }
    })
    .nullish(),
  image: z
    .string()
    .max(349551)
    .regex(/^data:image\/webp;base64,[A-Za-z0-9+/]+={0,2}$/)
    .nullish(),
});
// Stage under a random key outside the ledger lock. A replay, failed write or crash
// leaves only an expiring upload. Attachment and replacement commit with the goal.
async function stage(ownerId: string, image: string) {
  const bytes = Buffer.from(image.slice(image.indexOf(',') + 1), 'base64');
  check(bytes.length <= 262144, 'IMAGE_TOO_LARGE', 413);
  validateMedia(bytes, 'image/webp');
  const row = await db.wishlistImage.create({
    data: { ownerId, deleteAfter: new Date(Date.now() + 86400000) },
  });
  await store('PUT', ownerId + '/' + row.id, bytes);
  return row.id;
}
async function attach(tx: DB, ownerId: string, imageId?: string | null, previous?: string | null) {
  if (imageId === undefined) return {};
  if (imageId)
    await tx.wishlistImage.update({
      where: { id: imageId, ownerId, deleteAfter: { gt: new Date() } },
      data: { deleteAfter: null },
    });
  if (previous)
    await tx.wishlistImage.update({ where: { id: previous, ownerId }, data: { deleteAfter: new Date() } });
  return { imageId };
}
export function signed(c: { amountPaise: bigint; action: string }) {
  return c.action === 'RESERVE' ? c.amountPaise : -c.amountPaise;
}
export async function createCycle(tx: DB, a: Actor, v: z.infer<typeof cycle>, prior?: string) {
  cycleDays(v.startDate, v.endExclusive);
  check(!v.nextAllowanceDate || v.nextAllowanceDate > v.startDate, 'INVALID_ALLOWANCE_DATE', 422);
  const data = {
    ...v,
    startDate: new Date(v.startDate),
    endExclusive: new Date(v.endExclusive),
    nextAllowanceDate: v.nextAllowanceDate ? new Date(v.nextAllowanceDate) : null,
    expectedPaise: v.expectedPaise ? BigInt(v.expectedPaise) : null,
  };
  return prior
    ? (
        await tx.allowanceCycle.update({
          where: { id: prior, ownerId: a.uid },
          data: { ...data, version: { increment: 1 } },
        })
      ).id
    : (await tx.allowanceCycle.create({ data: { ...data, ownerId: a.uid } })).id;
}
export async function spend(
  tx: DB,
  ownerId: string,
  c: { startDate: Date; endExclusive: Date },
  categoryId?: string | null,
) {
  return (
    (
      await tx.ledgerPosting.aggregate({
        where: {
          ownerId,
          account: { type: 'EXPENSE' },
          entry: {
            categoryId: categoryId ?? undefined,
            effectiveDate: { gte: c.startDate, lt: c.endExclusive },
          },
        },
        _sum: { signedPaise: true },
      })
    )._sum.signedPaise ?? 0n
  );
}
export async function budgets(tx: DB, ownerId: string) {
  const rows = await tx.budget.findMany({
    where: { ownerId },
    include: { cycle: true },
    orderBy: { id: 'asc' },
  });
  return Promise.all(
    rows.map(async (b) => {
      const spentPaise = await spend(tx, ownerId, b.cycle, b.categoryId);
      const effectiveLimitPaise = b.limitPaise + b.carriedPaise;
      return {
        id: b.id,
        cycleId: b.cycleId,
        categoryId: b.categoryId ?? undefined,
        version: b.version,
        limitPaise: b.limitPaise,
        carriedPaise: b.carriedPaise,
        effectiveLimitPaise,
        spentPaise,
        remainingPaise: effectiveLimitPaise - spentPaise,
        alertThresholdPercent: b.alertThreshold,
        warning: spentPaise > 0n && spentPaise * 100n >= effectiveLimitPaise * BigInt(b.alertThreshold),
        archived: !!b.archivedAt,
        active: b.cycle.status === 'ACTIVE' && !b.archivedAt,
      };
    }),
  );
}
export async function goals(tx: DB, ownerId: string) {
  return (
    await tx.savingsGoal.findMany({
      where: { ownerId },
      include: { contributions: { orderBy: { createdAt: 'asc' } } },
      orderBy: { id: 'asc' },
    })
  ).map((g) => ({
    id: g.id,
    label: g.label,
    hasImage: !!g.imageId,
    priority: g.priority ?? undefined,
    shoppingUrl: g.shoppingUrl ?? undefined,
    targetPaise: g.targetPaise,
    targetDate: g.targetDate ? day(g.targetDate) : undefined,
    status: g.status,
    version: g.version,
    reservedPaise: sum(g.contributions.map(signed)),
    history: g.contributions.map(({ action, amountPaise, walletId, createdAt }) => ({
      action,
      amountPaise,
      walletId,
      createdAt,
    })),
  }));
}
export async function received(tx: DB, ownerId: string, c: { startDate: Date; endExclusive: Date }) {
  const total = await tx.ledgerPosting.aggregate({
    where: {
      ownerId,
      account: { purpose: 'ALLOWANCE_INCOME' },
      entry: { effectiveDate: { gte: c.startDate, lt: c.endExclusive } },
    },
    _sum: { signedPaise: true },
  });
  return -(total._sum.signedPaise ?? 0n);
}
export async function cycles(tx: DB, ownerId: string) {
  return Promise.all(
    (await tx.allowanceCycle.findMany({ where: { ownerId }, orderBy: { startDate: 'desc' } })).map(
      async (c) => ({
        ...c,
        receivedPaise: await received(tx, ownerId, c),
        startDate: day(c.startDate),
        endExclusive: day(c.endExclusive),
        nextAllowanceDate: c.nextAllowanceDate ? day(c.nextAllowanceDate) : undefined,
        expectedPaise: c.expectedPaise ?? undefined,
      }),
    ),
  );
}
const r = Router();
for (const [path, get] of [
  ['allowance-cycles', cycles],
  ['budgets', budgets],
  ['savings', goals],
] as const) {
  const base = '/' + path;
  r.get(base, async (req, res) => {
    list(req, res, await get(db, req.user!.id));
  });
  r.get(base + '/:id', async (req, res) => {
    const tid = id.parse(req.params.id);
    if (path === 'savings' && req.query.image === 'true') {
      const ownerId = req.user!.id;
      const { imageId } = found(
        await db.savingsGoal.findFirst({ where: { ownerId, id: tid, imageId: { not: null } } }),
      );
      const file = await fetch(signedUrl('GET', ownerId + '/' + imageId), {
        redirect: 'error',
        signal: AbortSignal.timeout(15000),
      }).catch(() => null);
      check(file?.ok && Number(file.headers.get('content-length')) <= 262144, 'STORAGE_UNAVAILABLE', 503);
      const bytes = Buffer.from(await file.arrayBuffer());
      validateMedia(bytes, 'image/webp');
      res.set('Cache-Control', 'private, no-store').type('image/webp').send(bytes);
      return;
    }
    ok(res, found((await get(db, req.user!.id)).find((x) => x.id === tid)));
  });
  for (const action of ['create', 'edit', 'archive'] as const) {
    const create = action === 'create',
      archive = action === 'archive';
    r[action === 'edit' ? 'patch' : 'post'](
      base + (create ? '' : '/:id') + (archive ? (path === 'allowance-cycles' ? '/close' : '/archive') : ''),
      (req, res, next) =>
        path === 'savings' && req.body?.image ? uploadRateLimiter(req, res, next) : next(),
      async (req, res) => {
        const tid = create ? undefined : id.parse(req.params.id);
        let imageId: string | null | undefined;
        if (path === 'savings' && !archive && req.body?.image !== undefined) {
          key.parse(req.get('Idempotency-Key'));
          const image = (create ? goal : goal.partial().extend({ expectedVersion: version })).parse(
            req.body,
          ).image;
          if (tid)
            found(
              await db.savingsGoal.findFirst({
                where: { id: tid, ownerId: req.user!.id, status: { not: 'ARCHIVED' } },
              }),
            );
          imageId = image ? await stage(req.user!.id, image) : null;
        }
        const ref = await write(req, req.body, async (tx, a) => {
          const ownerId = a.uid;
          if (create) {
            if (path === 'allowance-cycles') return createCycle(tx, a, cycle.parse(req.body));
            if (path === 'savings') {
              const v = goal.parse(req.body);
              return (
                await tx.savingsGoal.create({
                  data: {
                    ownerId,
                    label: v.label,
                    priority: v.priority,
                    shoppingUrl: v.shoppingUrl,
                    ...(await attach(tx, ownerId, imageId)),
                    targetPaise: BigInt(v.targetPaise),
                    targetDate: v.targetDate ? new Date(v.targetDate) : null,
                  },
                })
              ).id;
            }
            const v = budget.parse(req.body);
            await authorizeCategory(tx, ownerId, v.categoryId, 'EXPENSE');
            const c = found(
              await tx.allowanceCycle.findFirst({ where: { ownerId, id: v.cycleId, status: 'ACTIVE' } }),
            );
            const prev = await tx.budget.findFirst({
              where: {
                ownerId,
                categoryId: v.categoryId ?? null,
                archivedAt: null,
                cycle: { endExclusive: { lte: c.startDate }, status: 'CLOSED' },
              },
              include: { cycle: true },
              orderBy: { cycle: { endExclusive: 'desc' } },
            });
            const carriedPaise = prev
              ? carry(
                  prev.limitPaise + prev.carriedPaise,
                  await spend(tx, ownerId, prev.cycle, v.categoryId),
                  prev.cycle.carryover,
                )
              : 0n;
            return (
              await tx.budget.create({
                data: {
                  ownerId,
                  cycleId: c.id,
                  categoryId: v.categoryId,
                  limitPaise: BigInt(v.limitPaise),
                  carriedPaise,
                  alertThreshold: v.alertThresholdPercent,
                },
              })
            ).id;
          }
          const where = { id: tid!, ownerId };
          const ver = archive
            ? expected.parse(req.body).expectedVersion
            : version.parse(req.body?.expectedVersion);
          if (path === 'allowance-cycles') {
            const c = found(await tx.allowanceCycle.findFirst({ where }));
            check(c.version === ver && c.status === 'ACTIVE');
            if (archive)
              await tx.allowanceCycle.update({
                where,
                data: { status: 'CLOSED', version: { increment: 1 } },
              });
            else {
              const { expectedVersion: _, ...edits } = cycle
                .partial()
                .extend({ carryover: z.boolean().optional(), expectedVersion: version })
                .parse(req.body);
              void _;
              await createCycle(
                tx,
                a,
                cycle.parse({
                  startDate: day(c.startDate),
                  endExclusive: day(c.endExclusive),
                  nextAllowanceDate: c.nextAllowanceDate ? day(c.nextAllowanceDate) : undefined,
                  expectedPaise: c.expectedPaise?.toString(),
                  cadence: c.cadence,
                  carryover: c.carryover,
                  ...edits,
                }),
                c.id,
              );
            }
          } else if (path === 'budgets') {
            const b = found(await tx.budget.findFirst({ where }));
            check(b.version === ver && !b.archivedAt);
            const v = budget
              .omit({ cycleId: true, categoryId: true })
              .partial()
              .extend({ alertThresholdPercent: z.int().min(1).max(100).optional(), expectedVersion: version })
              .parse(req.body);
            await tx.budget.update({
              where,
              data: {
                version: { increment: 1 },
                limitPaise: v.limitPaise ? BigInt(v.limitPaise) : undefined,
                alertThreshold: v.alertThresholdPercent,
                archivedAt: archive ? new Date() : undefined,
              },
            });
          } else {
            const g = found(await tx.savingsGoal.findFirst({ where, include: { contributions: true } }));
            check(g.version === ver && g.status !== 'ARCHIVED');
            const reserved = sum(g.contributions.map(signed));
            check(!archive || !reserved, 'RELEASE_RESERVATIONS_FIRST');
            const v = goal.partial().extend({ expectedVersion: version }).parse(req.body);
            const target = v.targetPaise ? BigInt(v.targetPaise) : g.targetPaise;
            await tx.savingsGoal.update({
              where,
              data: {
                label: v.label,
                targetPaise: target,
                priority: v.priority,
                shoppingUrl: v.shoppingUrl,
                ...(await attach(tx, ownerId, imageId, g.imageId)),
                targetDate: v.targetDate ? new Date(v.targetDate) : v.targetDate,
                status: archive ? 'ARCHIVED' : reserved >= target ? 'COMPLETED' : 'ACTIVE',
                version: { increment: 1 },
              },
            });
          }
          return tid!;
        });
        const row = found((await get(db, req.user!.id)).find((x) => x.id === ref));
        ok(
          res,
          archive && path === 'budgets' ? { id: ref, version: row.version, status: 'ARCHIVED' } : row,
          create ? 201 : 200,
        );
      },
    );
  }
}
for (const release of [false, true])
  r.post('/savings/:id/' + (release ? 'release' : 'reserve'), async (req, res) => {
    const goalId = id.parse(req.params.id),
      v = z.strictObject({ walletId: id, amountPaise: amount }).parse(req.body);
    await write(req, v, async (tx, a) => {
      const ownerId = a.uid,
        w = await activeWallet(tx, ownerId, v.walletId);
      const g = found(
        await tx.savingsGoal.findFirst({
          where: { id: goalId, ownerId, status: { not: 'ARCHIVED' } },
          include: { contributions: true },
        }),
      );
      const all = await tx.savingsContribution.findMany({ where: { ownerId, walletId: w.id } });
      const n = BigInt(v.amountPaise);
      reserveFunds(
        await balance(tx, ownerId, w.accountId),
        sum(all.map(signed)),
        sum(all.filter((x) => x.goalId === goalId).map(signed)),
        n,
        release,
      );
      await tx.savingsContribution.create({
        data: {
          goalId,
          walletId: w.id,
          ownerId,
          amountPaise: n,
          action: release ? 'RELEASE' : 'RESERVE',
          idempotencyRef: randomUUID(),
        },
      });
      const total = sum(g.contributions.map(signed)) + (release ? -n : n);
      await tx.savingsGoal.update({
        where: { id: goalId, ownerId },
        data: { version: { increment: 1 }, status: total >= g.targetPaise ? 'COMPLETED' : 'ACTIVE' },
      });
      if (!release)
        await tx.notification.create({
          data: {
            ownerId,
            type: 'SAVINGS_GOAL',
            dedupeKey: 'reserve:' + goalId + ':' + g.version,
            payload: {},
          },
        });
      return goalId;
    });
    ok(res, found((await goals(db, req.user!.id)).find((g) => g.id === goalId)));
  });
export async function budgetAlerts(tx: DB, uid: string) {
  const p = await tx.preference.findUnique({ where: { userId: uid } });
  if (p?.notifyBudget)
    for (const b of await budgets(tx, uid))
      if (b.active && b.warning)
        await notice(tx, uid, 'BUDGET_THRESHOLD', 'budget:' + b.id, { budgetId: b.id });
}
export default r;

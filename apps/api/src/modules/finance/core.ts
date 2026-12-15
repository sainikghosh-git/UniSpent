import { createHash } from 'node:crypto';
import type { Request, Response } from 'express';
import type { Prisma } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../../config/prisma';
import { AppError } from '../../middleware/errorHandler';
export type DB = Prisma.TransactionClient;
export const id = z.uuid(),
  date = z.iso.date(),
  label = z.string().trim().min(1).max(100),
  note = z.string().trim().max(500);
export const unsigned = z.string().regex(/^(0|[1-9]\d{0,14})$/),
  amount = unsigned.refine((x) => x !== '0'),
  version = z.int().positive();
export const expected = z.strictObject({ expectedVersion: version });
export const key = z.string().trim().min(8).max(128);
export const day = (d: Date) => d.toISOString().slice(0, 10);
export const today = (zone: string, now = new Date()) =>
  new Intl.DateTimeFormat('sv-SE', { timeZone: zone }).format(now);
export const plus = (d: string, n: number) => day(new Date(Date.parse(d) + n * 86400000));
export const days = (a: string, b: string) => (Date.parse(b) - Date.parse(a)) / 86400000;
export const sum = (xs: bigint[]) => xs.reduce((a, b) => a + b, 0n);
export const pos = (n: bigint) => (n > 0n ? n : 0n);
export function check(ok: unknown, code = 'CONFLICT', status = 409): asserts ok {
  if (!ok) throw new AppError(code, code.replaceAll('_', ' '), status);
}
export function found<T>(item: T | null | undefined): T {
  check(item, 'NOT_FOUND', 404);
  return item;
}
export function json(data: unknown) {
  return JSON.parse(
    JSON.stringify(data, (_, v) => (typeof v === 'bigint' ? String(v) : v)),
  ) as Prisma.InputJsonValue;
}
export const ok = (res: Response, data: unknown, status = 200) =>
  res.status(status).json({ success: true, data });
export function list(req: Request, res: Response, rows: { id: string }[], meta?: object) {
  const { limit, cursor } = z
    .object({ limit: z.coerce.number().int().min(1).max(100).default(25), cursor: id.optional() })
    .parse(req.query);
  const start = cursor ? rows.findIndex((r) => r.id === cursor) + 1 : 0;
  check(!cursor || start, 'INVALID_CURSOR', 400);
  const data = rows.slice(start, start + limit),
    hasMore = start + limit < rows.length;
  res.json({
    success: true,
    data,
    ...meta,
    pagination: { hasMore, nextCursor: hasMore ? data.at(-1)?.id : null },
  });
}
export function hash(data: unknown) {
  return createHash('sha256')
    .update(
      JSON.stringify(data, (_, v) =>
        v && typeof v === 'object' && !Array.isArray(v)
          ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => a.localeCompare(b)))
          : v,
      ),
    )
    .digest('hex');
}
export type Actor = { uid: string; zone: string; now: string };
export async function actor(db: DB, uid: string): Promise<Actor> {
  const zone = found(await db.preference.findUnique({ where: { userId: uid } })).timezone;
  return { uid, zone, now: today(zone) };
}
export async function write(req: Request, input: unknown, run: (tx: DB, a: Actor) => Promise<string>) {
  const ownerId = req.user!.id,
    operation = req.method + ' ' + req.route.path,
    scope = { ownerId, operation, key: key.parse(req.get('Idempotency-Key')) };
  const requestHash = hash([req.params, input]);
  for (let attempt = 0; ; attempt++) {
    try {
      return await prisma.$transaction(
        async (tx) => {
          const active = await tx.$queryRaw<
            { id: string }[]
          >`SELECT id FROM unispent."Profile" WHERE id=${ownerId} AND status='ACTIVE' FOR UPDATE`;
          check(active.length, 'FORBIDDEN', 403);
          const prior = await tx.idempotencyKey.findUnique({ where: { ownerId_operation_key: scope } });
          if (prior) {
            check(prior.requestHash === requestHash && prior.resultRef, 'KEY_REUSED');
            return prior.resultRef;
          }
          const resultRef = await run(tx, await actor(tx, ownerId));
          await tx.idempotencyKey.create({
            data: { ...scope, requestHash, resultRef, expiresAt: new Date(Date.now() + 86400000) },
          });
          await tx.auditEvent.create({
            data: { actorId: ownerId, eventType: operation, requestId: req.requestId, outcome: 'COMMITTED' },
          });
          return resultRef;
        },
        { timeout: 45000, maxWait: 10000 },
      );
    } catch (e) {
      const failure = e as { code?: string; meta?: { code?: string } };
      // Raw row locks may report SQLSTATE through Prisma's P2010 wrapper.
      const code = failure.code === 'P2010' ? failure.meta?.code : failure.code;
      if (attempt >= 2 || !['P2034', '40P01', '40001'].includes(String(code))) throw e;
      await new Promise((r) => setTimeout(r, 30 * (attempt + 1)));
    }
  }
}
export function range(q: unknown) {
  const r = z
    .object({
      startDate: date.optional(),
      endExclusive: date.optional(),
      walletId: id.optional(),
      categoryId: id.optional(),
    })
    .parse(q);
  check(!r.startDate || !r.endExclusive || r.startDate < r.endExclusive, 'INVALID_RANGE', 400);
  return r;
}
export async function authorizeCategory(
  db: DB,
  userId: string,
  categoryId: string | undefined,
  kind: 'INCOME' | 'EXPENSE',
) {
  if (categoryId)
    found(await db.category.findFirst({ where: { id: categoryId, userId, kind, archivedAt: null } }));
}
export async function activeWallet(db: DB, userId: string, walletId: string) {
  return found(await db.wallet.findFirst({ where: { userId, id: walletId, status: 'ACTIVE' } }));
}
export async function notice(
  db: DB,
  ownerId: string,
  type: Prisma.NotificationCreateManyInput['type'],
  dedupeKey: string,
  payload: Prisma.InputJsonValue,
) {
  const created = await db.notification.createManyAndReturn({
    data: [{ ownerId, type, dedupeKey, payload }],
    skipDuplicates: true,
  });
  if (created[0] && (await db.preference.findUnique({ where: { userId: ownerId } }))?.emailNotifications)
    await db.outboxEvent.create({
      data: { aggregateId: created[0].id, kind: 'NOTIFICATION', payload: {}, nextAttempt: new Date() },
    });
}

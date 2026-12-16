import { Router, type Request, type Response } from 'express';
import { z } from 'zod';
import type { Notification } from '@prisma/client';
import { getEnv } from '../../config/env';
import { prisma as db } from '../../config/prisma';
import { id, ok, check, list, write } from './core';
import { neon, cookie, sessionName } from '../identity/provider';
const r = Router();
const feedback = z.strictObject({
  type: z.enum(['BUG', 'SUGGESTION', 'SUPPORT']),
  message: z.string().trim().min(5).max(2000),
  contactEmail: z.email().max(254).optional(),
});
export async function contact(req: Request, res: Response) {
  const v = feedback.parse(req.body);
  const type = v.type === 'SUGGESTION' ? 'FEATURE' : v.type === 'BUG' ? 'BUG' : 'GENERAL';
  if (req.user) {
    const ref = await write(
      req,
      v,
      async (tx, a) => (await tx.feedback.create({ data: { ...v, type, ownerId: a.uid } })).id,
    );
    ok(res, { id: ref, status: 'NEW' }, 201);
  } else {
    const f = await db.feedback.create({ data: { ...v, type } });
    ok(res, { id: f.id, status: f.status });
  }
}
r.post('/feedback', contact);
const titles = {
  ACCOUNT_UPDATE: 'Account setup complete',
  SAVINGS_GOAL: 'Savings reserved',
  ALLOWANCE_RECEIVED: 'Allowance update',
  BUDGET_THRESHOLD: 'Budget alert',
  BILL_DUE: 'Upcoming commitment',
  GROUP_UPDATE: 'Shared activity',
  WEEKLY_RECAP: 'Your weekly recap is available',
  SETTLEMENT_RECEIVED: 'Settlement update',
  SETTLEMENT_SENT: 'Settlement update',
};
function view(x: Notification) {
  return {
    id: x.id,
    type: x.type,
    title: titles[x.type],
    payload: x.payload,
    readAt: x.readAt,
    createdAt: x.createdAt,
  };
}
r.get('/notifications', async (req, res) => {
  const ownerId = req.user!.id;
  const state = z.enum(['ALL', 'READ', 'UNREAD']).default('ALL').parse(req.query.state);
  const rows = await db.notification.findMany({
    where: { ownerId, readAt: state === 'READ' ? { not: null } : state === 'UNREAD' ? null : undefined },
    orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
  });
  list(req, res, rows.map(view), { unreadCount: rows.filter((n) => !n.readAt).length });
});
r.post('/notifications/:id/read', async (req, res) => {
  z.strictObject({}).parse(req.body ?? {});
  const where = { id: id.parse(req.params.id), ownerId: req.user!.id };
  await write(req, {}, async (tx) => {
    const owned = await tx.notification.findUniqueOrThrow({ where });
    if (!owned.readAt) await tx.notification.update({ where, data: { readAt: new Date() } });
    return where.id;
  });
  ok(res, view(await db.notification.findUniqueOrThrow({ where })));
});
r.post('/notifications/read-all', async (req, res) => {
  z.strictObject({}).parse(req.body ?? {});
  const ownerId = req.user!.id;
  const count = await write(req, {}, async (tx) =>
    String(
      (await tx.notification.updateMany({ where: { ownerId, readAt: null }, data: { readAt: new Date() } }))
        .count,
    ),
  );
  ok(res, { id: ownerId, status: 'READ', count: Number(count) });
});
r.delete('/account', async (req, res) => {
  const v = z.strictObject({ confirm: z.literal(true) }).parse(req.body);
  const age = Date.now() - (req.authenticatedAt?.getTime() ?? 0);
  check(age >= 0 && age < 300000, 'REAUTHENTICATE', 403);
  const revoked = await neon('revoke-sessions', {}, cookie(req));
  check(revoked.ok, 'REVOCATION_FAILED', 503);
  const ref = await write(req, v, async (tx, a) => {
    await tx.profile.update({ where: { id: a.uid, status: 'ACTIVE' }, data: { status: 'DELETION_PENDING' } });
    return (
      await tx.deletionJob.create({
        data: { ownerId: a.uid, requestedAt: new Date(), policyVersion: 'AWAITING_OWNER_POLICY' },
      })
    ).id;
  });
  res.clearCookie(sessionName, { secure: true, httpOnly: true, sameSite: 'lax' });
  ok(res, { id: ref, status: 'PENDING' }, 202);
});
r.use('/admin', async (req, _res, next) => {
  const actorId = req.user!.id;
  check(
    getEnv()
      .ADMIN_PROFILE_IDS.split(',')
      .map((s) => s.trim())
      .includes(actorId),
    'FORBIDDEN',
    403,
  );
  await db.auditEvent.create({
    data: { actorId, eventType: 'ADMIN_READ', requestId: req.requestId, outcome: 'AUTHORIZED' },
  });
  next();
});
r.get('/admin/metrics', async (_req, res) => {
  const activeAccounts = await db.profile.count({ where: { status: 'ACTIVE' } });
  const feedbackCount = await db.feedback.count();
  const pending = await db.outboxEvent.findFirst({
    where: { status: 'PENDING' },
    orderBy: { nextAttempt: 'asc' },
  });
  const usage = await db.aiUsage.aggregate({ where: { ownerId: 'global' }, _sum: { requestCount: true } });
  ok(res, {
    activeAccounts,
    feedbackCount,
    queueLagSeconds: pending
      ? Math.max(0, Math.floor((Date.now() - pending.nextAttempt.getTime()) / 1000))
      : 0,
    providerRequests: usage._sum.requestCount ?? 0,
  });
});
r.get('/admin/feedback', async (req, res) => {
  list(
    req,
    res,
    await db.feedback.findMany({
      orderBy: { createdAt: 'desc' },
      select: { id: true, status: true, type: true, message: true, createdAt: true },
    }),
  );
});
export default r;

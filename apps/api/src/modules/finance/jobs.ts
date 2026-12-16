import { prisma as db } from '../../config/prisma';
import { getEnv } from '../../config/env';
import { actor, day, plus, notice } from './core';
import { budgetAlerts } from './planning';
import { generate } from './recurring';
import { store } from './storage';
export async function tick(ownerId: string) {
  await db.$transaction(
    async (tx) => {
      const locked = await tx.$queryRaw<
        { id: string }[]
      >`SELECT id FROM unispent."Profile" WHERE id=${ownerId} AND status='ACTIVE' FOR UPDATE`;
      if (!locked.length) return;
      const { now } = await actor(tx, ownerId);
      await generate(tx, ownerId, plus(now, 33));
      await budgetAlerts(tx, ownerId);
      const prefs = await tx.preference.findUniqueOrThrow({ where: { userId: ownerId } });
      const monday = plus(now, -((new Date(now).getUTCDay() + 6) % 7));
      if (prefs.notifyWeekly)
        await notice(tx, ownerId, 'WEEKLY_RECAP', 'week:' + monday, {
          startDate: plus(monday, -7),
          endExclusive: monday,
        });
      if (prefs.notifyAllowance) {
        const cycle = await tx.allowanceCycle.findFirst({ where: { ownerId, status: 'ACTIVE' } });
        if (cycle?.nextAllowanceDate && day(cycle.nextAllowanceDate) <= now)
          await notice(tx, ownerId, 'BILL_DUE', 'allowance:' + cycle.id + day(cycle.nextAllowanceDate), {
            cycleId: cycle.id,
            kind: 'EXPECTED_ALLOWANCE',
          });
      }
      await tx.inputDraft.updateMany({
        where: { ownerId, state: 'PENDING', expiresAt: { lte: new Date() } },
        data: { state: 'EXPIRED', validatedCandidates: [] },
      });
      await tx.receipt.updateMany({
        where: { ownerId, transactionId: null, deleteAfter: { lte: new Date() } },
        data: { status: 'EXPIRED' },
      });
    },
    { timeout: 45000 },
  );
  const unused = await db.wishlistImage.findMany({ where: { ownerId, deleteAfter: { lte: new Date() } } });
  for (const item of unused) {
    await store('DELETE', ownerId + '/' + item.id);
    await db.wishlistImage.deleteMany({ where: { id: item.id, ownerId, deleteAfter: { lte: new Date() } } });
  }
  const expired = await db.receipt.findMany({
    where: { ownerId, status: 'EXPIRED', storageKey: { not: null } },
  });
  for (const item of expired) {
    await store('DELETE', item.storageKey!);
    await db.receipt.update({
      where: { id: item.id, ownerId, status: 'EXPIRED' },
      data: { storageKey: null, contentHash: null },
    });
  }
}
export async function deliver() {
  const env = getEnv();
  if (!env.BREVO_API_KEY || !env.EMAIL_FROM) return;
  const pending = await db.outboxEvent.findMany({
    where: {
      kind: 'NOTIFICATION',
      status: { in: ['PENDING', 'PROCESSING'] },
      nextAttempt: { lte: new Date() },
    },
    orderBy: { nextAttempt: 'asc' },
    take: 20,
  });
  for (const e of pending) {
    const claim = await db.outboxEvent.updateMany({
      where: { id: e.id, status: e.status, attempts: e.attempts, nextAttempt: e.nextAttempt },
      data: { attempts: { increment: 1 }, status: 'PROCESSING', nextAttempt: new Date(Date.now() + 90000) },
    });
    if (!claim.count) continue;
    const n = await db.notification.findUnique({
      where: { id: e.aggregateId },
      include: { owner: { include: { preferences: true } } },
    });
    let success = !n || !!n.readAt || !n.owner.preferences?.emailNotifications || n.owner.status !== 'ACTIVE';
    const age = Date.now() - e.createdAt.getTime();
    const stale = age > 24 * 3600000 || (e.attempts > 0 && age >= 29 * 60000);
    if (!success && !stale && n && e.attempts < 4) {
      const response = await fetch('https://api.brevo.com/v3/smtp/email', {
        method: 'POST',
        redirect: 'error',
        signal: AbortSignal.timeout(7000),
        headers: { 'api-key': env.BREVO_API_KEY, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          headers: { idempotencyKey: e.id },
          sender: { name: 'UniSpent', email: env.EMAIL_FROM },
          to: [{ email: n.owner.email }],
          subject: 'UniSpent update',
          textContent: 'You have a new notification. Sign in to UniSpent to review it.',
        }),
      }).catch(() => null);
      success = !!response?.ok;
      if (response?.status === 400)
        success =
          ((await response.json().catch(() => null)) as { code?: string } | null)?.code ===
          'duplicate_parameter';
      else await response?.body?.cancel();
    }
    await db.outboxEvent.updateMany({
      where: { id: e.id, attempts: e.attempts + 1 },
      data: {
        status: success ? 'COMPLETED' : e.attempts >= 3 || stale ? 'FAILED' : 'PENDING',
        nextAttempt: new Date(Date.now() + 60000 * 2 ** e.attempts),
      },
    });
  }
}

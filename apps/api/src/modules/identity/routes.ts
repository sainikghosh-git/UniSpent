import { Router, type Request } from 'express';
import { createHash } from 'node:crypto';
import { type Category, Prisma } from '@prisma/client';
import { z } from 'zod';
import { categoryInputSchema, onboardingInputSchema, profilePatchSchema } from '@unispent/validation';
import { paginationSchema, uuidSchema } from '@unispent/shared/schemas';
import { prisma } from '../../config/prisma.js';
import { AppError } from '../../middleware/errorHandler.js';

import { actor } from '../finance/core';
import { open, walletInput } from '../finance/ledger';
import { cycle, createCycle } from '../finance/planning';
const router = Router();
const missing = () => new AppError('NOT_FOUND', 'Resource not found', 404);
const conflict = () => new AppError('CONFLICT', 'Conflicting request or stale version', 409);
const version = z.number().int().positive();
const label = z.string().trim().min(1).max(100);
const category = categoryInputSchema.extend({ label }).strict();
const patch = category.omit({ kind: true }).partial().extend({ expectedVersion: version });
const output = category.extend({ id: uuidSchema, archived: z.boolean(), version });
// Suggestions are editable labels, never inferred balances or actual budget commitments.
const suggestions = {
  DAY_SCHOLAR: ['Transport', 'Food & canteen', 'Education'],
  HOSTELLER: ['Hostel & rent', 'Food & canteen', 'Entertainment'],
  PG: ['Hostel & rent', 'Food & canteen', 'Subscriptions'],
  OTHER: [],
};
const patchProfile = profilePatchSchema.extend({
  setupDraft: z
    .strictObject({
      step: z.int().min(1).max(4),
      cycle: cycle.optional(),
      wallets: z.array(walletInput).max(10),
    })
    .optional(),
});
const profileOutput = patchProfile.extend({
  accountHint: z.string(),
  suggestedCategories: z.array(label),
  id: uuidSchema,
  displayName: label.nullable(),
  onboardingComplete: z.boolean(),
  emailVerified: z.literal(true),
});
const ok = <T>(data: T) => ({ success: true, data });

async function mutate(
  req: Request,
  operation: string,
  input: unknown,
  run: (tx: Prisma.TransactionClient) => Promise<string>,
) {
  const key = z.string().trim().min(8).max(128).parse(req.get('Idempotency-Key'));
  const ownerId = req.user!.id;
  const requestHash = createHash('sha256').update(JSON.stringify(input)).digest('hex');
  return prisma.$transaction(
    async (tx) => {
      // Serialize retries on this actor, including concurrent onboarding attempts.
      const active = await tx.$queryRaw<{ id: string }[]>`SELECT id FROM unispent."Profile"
      WHERE id=${ownerId} AND status='ACTIVE' FOR UPDATE`;
      if (!active.length) throw missing();
      const scope = { ownerId, operation, key };
      const prior = await tx.idempotencyKey.findUnique({ where: { ownerId_operation_key: scope } });
      if (prior) {
        if (prior.requestHash !== requestHash || !prior.resultRef) throw conflict();
        return prior.resultRef;
      }
      const resultRef = await run(tx);
      await tx.idempotencyKey.create({
        data: { ...scope, requestHash, resultRef, expiresAt: new Date(Date.now() + 86400000) },
      });
      return resultRef;
    },
    { timeout: 15000 },
  );
}

async function profile(id: string) {
  const p = await prisma.profile.findFirst({
    where: { id, status: 'ACTIVE' },
    include: { preferences: true },
  });
  if (!p?.preferences) throw missing();
  const v = p.preferences;
  return profileOutput.parse({
    suggestedCategories: v.lifestyle ? suggestions[v.lifestyle] : [],
    id: p.id,
    accountHint: p.email.slice(0, 1) + '•••@' + p.email.split('@').at(-1) + ' · ' + p.id.slice(0, 8),
    setupDraft: p.onboardingCompletedAt ? undefined : (p.setupDraft ?? undefined),
    displayName: p.displayName,
    emailVerified: p.emailVerified,
    onboardingComplete: !!p.onboardingCompletedAt,
    timezone: v.timezone,
    lifestyle: v.lifestyle ?? undefined,
    theme: v.theme,
    privacyMode: v.privacyMode,
    emailNotifications: v.emailNotifications,
    aiConsent: v.aiConsent,
    retainReceipts: v.retainReceipts,
    notificationPreferences: {
      allowance: v.notifyAllowance,
      budget: v.notifyBudget,
      bills: v.notifyBills,
      groups: v.notifyGroups,
      weekly: v.notifyWeekly,
    },
  });
}
function update(id: string, input: z.infer<typeof patchProfile>, complete = false) {
  const { displayName, setupDraft, notificationPreferences: n, ...prefs } = input;
  return {
    where: {
      id,
      status: 'ACTIVE' as const,
      ...(complete || setupDraft ? { onboardingCompletedAt: null } : {}),
    },
    data: {
      displayName,
      setupDraft: complete ? Prisma.DbNull : setupDraft,
      onboardingCompletedAt: complete ? new Date() : undefined,
      preferences: {
        update: {
          ...prefs,
          notifyAllowance: n?.allowance,
          notifyBudget: n?.budget,
          notifyBills: n?.bills,
          notifyGroups: n?.groups,
          notifyWeekly: n?.weekly,
        },
      },
    },
  };
}
router.get('/me', async (req, res) => {
  res.json(ok(await profile(req.user!.id)));
});
router.patch('/me', async (req, res) => {
  const id = req.user!.id;
  const input = patchProfile.parse(req.body);
  await prisma.profile.update(update(id, input));
  res.json(ok(await profile(id)));
});
router.post('/onboarding', async (req, res) => {
  const input = onboardingInputSchema
    .extend({ wallets: z.array(walletInput).max(10), cycle: cycle.optional() })
    .parse(req.body);
  const id = req.user!.id;
  await mutate(req, 'onboarding', input, async (tx) => {
    const current = await tx.profile.findUniqueOrThrow({ where: { id } });
    if (current.onboardingCompletedAt) throw conflict();
    await tx.profile.update(update(id, input.profile, true));
    await tx.notification.create({
      data: { ownerId: id, type: 'ACCOUNT_UPDATE', dedupeKey: 'onboarding:' + id, payload: {} },
    });
    const a = await actor(tx, id);
    for (const wallet of input.wallets) await open(tx, a, wallet);
    if (input.cycle) await createCycle(tx, a, input.cycle);
    return id;
  });
  res.json(ok(await profile(id)));
});

function present(c: Category) {
  return output.parse({
    id: c.id,
    label: c.label,
    kind: c.kind,
    iconKey: c.iconKey ?? undefined,
    color: c.color ?? undefined,
    archived: !!c.archivedAt,
    version: c.version,
  });
}
async function owned(userId: string, id: string) {
  const c = await prisma.category.findFirst({ where: { id, userId } });
  if (!c) throw missing();
  return present(c);
}
router.get('/categories', async (req, res) => {
  const userId = req.user!.id;
  const { cursor, limit } = paginationSchema
    .extend({ cursor: uuidSchema.optional() })
    .strict()
    .parse(req.query);
  const rows = await prisma.category.findMany({
    where: { userId, id: { gt: cursor } },
    orderBy: { id: 'asc' },
    take: limit + 1,
  });
  const hasMore = rows.length > limit;
  const data = rows.slice(0, limit).map(present);
  res.json({ ...ok(data), pagination: { hasMore, nextCursor: hasMore ? data.at(-1)?.id : null } });
});
router.get('/categories/:id', async (req, res) => {
  res.json(ok(await owned(req.user!.id, uuidSchema.parse(req.params.id))));
});
router.post('/categories', async (req, res) => {
  const input = category.parse(req.body);
  const userId = req.user!.id;
  const id = await mutate(
    req,
    'category.create',
    input,
    async (tx) => (await tx.category.create({ data: { ...input, userId } })).id,
  );
  res.status(201).json(ok(await owned(userId, id)));
});
for (const archive of [true, false]) {
  router[archive ? 'post' : 'patch']('/categories/:id' + (archive ? '/archive' : ''), async (req, res) => {
    const userId = req.user!.id;
    const id = uuidSchema.parse(req.params.id);
    const input = archive
      ? z.strictObject({ expectedVersion: version }).parse(req.body)
      : patch.parse(req.body);
    const { expectedVersion, ...changes } = input;
    await mutate(req, archive ? 'category.archive' : 'category.patch', { id, ...input }, async (tx) => {
      const result = await tx.category.updateMany({
        where: { id, userId, version: expectedVersion, archivedAt: null },
        data: { ...changes, archivedAt: archive ? new Date() : undefined, version: { increment: 1 } },
      });
      if (!result.count) {
        if (!(await tx.category.findFirst({ where: { id, userId } }))) throw missing();
        throw conflict();
      }
      return id;
    });
    const c = await owned(userId, id);
    res.json(ok(archive ? { id, status: 'ARCHIVED', version: c.version } : c));
  });
}
export default router;

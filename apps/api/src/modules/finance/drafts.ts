import { Router } from 'express';
import { createHmac, randomUUID } from 'node:crypto';
import { z } from 'zod';
import { prisma as db } from '../../config/prisma';
import { getEnv } from '../../config/env';
import { aiRateLimiter } from '../../middleware/rateLimiter';
import { type DB, check, found, id, day, json, ok, write } from './core';
import { parseOne, parseText, fallback, candidate } from './parser';
import { input, post } from './ledger';
import { present } from './routes';
const env = getEnv();
const text = z.strictObject({
  text: z.string().trim().min(1).max(Math.min(env.AI_MAX_INPUT_CHARS, 2000)),
  locale: z.enum(['en-IN', 'hi-IN', 'hinglish']).default('en-IN'),
});
const receipt = z.strictObject({
  files: z
    .array(
      z.strictObject({
        clientFileId: z.string().min(1).max(100),
        mimeType: z.enum(['image/png', 'image/jpeg', 'image/webp', 'application/pdf']),
        contentHash: z
          .string()
          .regex(/^[0-9a-f]{64}$/i)
          .optional(),
        extractedText: z.string().trim().min(1).max(10000),
      }),
    )
    .min(1)
    .max(env.RECEIPT_BATCH_MAX),
  locale: text.shape.locale,
});
const confirm = z.strictObject({
  rows: z
    .array(
      z.strictObject({
        candidateId: id,
        transaction: input,
        overridePossibleDuplicate: z.boolean().optional(),
      }),
    )
    .min(1)
    .max(10),
});
const stored = candidate.extend({
  candidateId: id,
  clientFileId: z.string().optional(),
  merchant: z.string().nullable(),
  sourceStatus: z.enum(['BLOCKED', 'UNKNOWN', 'SUCCESS']),
  duplicateWarning: z.string().optional(),
  fingerprints: z.array(z.string()),
  referenceSuffix: z.string().optional(),
});
function digest(ownerId: string, value: string) {
  check(env.RECEIPT_HMAC_KEY, 'SCAN_KEY_REQUIRED', 503);
  return createHmac('sha256', env.RECEIPT_HMAC_KEY)
    .update(ownerId + ':' + value)
    .digest('hex');
}
async function quota(tx: DB, ownerId: string, bucket: string, max: number) {
  const key = { ownerId, quotaBucket: bucket + day(new Date()) };
  const row = await tx.aiUsage.upsert({
    where: { ownerId_quotaBucket: key },
    create: { ...key, requestCount: 1 },
    update: { requestCount: { increment: 1 } },
  });
  check(row.requestCount <= max, 'QUOTA_EXCEEDED', 429);
}
// Optional JSON adapter. Only the operator can configure the destination, never a request.
async function provider(value: string, locale: string) {
  const endpoint = env.AI_ENDPOINT;
  check(
    endpoint && env.AI_API_KEY && env.AI_MODEL && env.AI_PROVIDER === 'structured-json',
    'PROVIDER_DISABLED',
    503,
  );
  const res = await fetch(endpoint, {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + env.AI_API_KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: env.AI_MODEL,
      locale,
      text: value,
      schema: z.toJSONSchema(z.strictObject({ candidates: z.array(candidate).max(10) })),
    }),
    redirect: 'error',
    signal: AbortSignal.timeout(4500),
  });
  check(res.ok && res.body);
  const reader = res.body.getReader(),
    chunks: Uint8Array[] = [];
  let size = 0;
  try {
    for (;;) {
      const part = await reader.read();
      if (part.done) break;
      size += part.value.length;
      check(size <= 16384);
      chunks.push(part.value);
    }
  } finally {
    await reader.cancel();
  }
  return JSON.parse(Buffer.concat(chunks).toString('utf8')) as unknown;
}
const r = Router();
for (const scan of [false, true])
  r.post(scan ? '/receipts/parse' : '/ai/parse-expense', aiRateLimiter, async (req, res) => {
    const ownerId = req.user!.id;
    const data = scan ? receipt.parse(req.body) : text.parse(req.body);
    const draftId = await write(req, data, async (tx, a) => {
      await quota(tx, ownerId, 'draft:', env.AI_DAILY_USER_LIMIT);
      const items: (z.infer<typeof candidate> & {
        ref?: string;
        sourceStatus: string;
        merchant: string | null;
        clientFileId?: string;
        contentHash?: string;
      })[] =
        'files' in data
          ? data.files.map((f) => ({
              ...parseOne(f.extractedText, a.now, true),
              clientFileId: f.clientFileId,
              contentHash: f.contentHash,
            }))
          : parseText(data.text, a.now).map((x) => ({
              ...x,
              clientFileId: undefined,
              contentHash: undefined,
            }));
      check(items.length > 0 && items.length <= 10, 'REVIEW_MANUALLY', 422);
      if (
        'text' in data &&
        env.AI_ENABLED &&
        env.AI_GLOBAL_DAILY_BUDGET &&
        items.every((x) => x.sourceStatus !== 'BLOCKED') &&
        items.some((x) => !x.amountPaise) &&
        (await tx.preference.findUnique({ where: { userId: ownerId } }))?.aiConsent
      ) {
        await quota(tx, 'global', 'external:', env.AI_GLOBAL_DAILY_BUDGET);
        const suggestions = await fallback(data.text, data.locale, provider);
        if (suggestions)
          items.splice(
            0,
            items.length,
            ...suggestions.map((x) => ({
              ...x,
              needsReview: ['provider', 'wallet'],
              merchant: null,
              sourceStatus: 'UNKNOWN',
              contentHash: undefined,
              clientFileId: undefined,
              ref: undefined,
            })),
          );
      }
      const candidates = [];
      const categories = await tx.category.findMany({ where: { userId: ownerId, archivedAt: null } });
      const favorites = await tx.favorite.findMany({ where: { ownerId } });
      for (const { ref, contentHash, ...v } of items) {
        const fingerprints = scan
          ? [
              ...(ref ? [digest(ownerId, 'ref:' + ref)] : []),
              ...(contentHash ? [digest(ownerId, 'hash:' + contentHash.toLowerCase())] : []),
            ]
          : [];
        const exact =
          fingerprints.length &&
          (await tx.receiptFingerprint.count({ where: { ownerId, digest: { in: fingerprints } } }));
        const similar =
          v.effectiveDate &&
          v.amountPaise &&
          (await tx.transaction.count({
            where: {
              ownerId,
              status: 'ACTIVE',
              amountPaise: BigInt(v.amountPaise),
              effectiveDate: new Date(v.effectiveDate),
              method: v.paymentMethod ?? undefined,
              merchant: v.merchant ?? undefined,
            },
          }));
        const fav = favorites.find(
          (f) => f.kind === v.kind && v.description?.toLowerCase().includes(f.label.toLowerCase()),
        );
        const categorySuggestion =
          categories.find((c) => c.kind === v.kind && c.id === fav?.categoryId)?.label ??
          categories.find((c) => c.kind === v.kind && c.label === v.categorySuggestion)?.label ??
          null;
        candidates.push(
          stored.parse({
            ...v,
            categorySuggestion,
            fingerprints,
            referenceSuffix: ref?.slice(-4),
            candidateId: randomUUID(),
            duplicateWarning: exact ? 'EXACT' : similar ? 'POSSIBLE' : undefined,
          }),
        );
      }
      return (
        await tx.inputDraft.create({
          data: {
            ownerId,
            source: scan ? 'SCAN' : 'AI',
            validatedCandidates: json(candidates),
            expiresAt: new Date(Date.now() + 86400000),
            confirmKey: randomUUID(),
          },
        })
      ).id;
    });
    const d = found(
      await db.inputDraft.findFirst({
        where: { id: draftId, ownerId, state: 'PENDING', expiresAt: { gt: new Date() } },
      }),
    );
    const candidates = z
      .array(stored)
      .parse(d.validatedCandidates)
      .map(({ fingerprints, ...v }) => {
        void fingerprints;
        return v;
      });
    ok(res, { draftId, expiresAt: d.expiresAt, candidates, requiresConfirmation: true });
  });
r.post('/input-drafts/:id/confirm', async (req, res) => {
  const v = confirm.parse(req.body),
    draftId = id.parse(req.params.id),
    ownerId = req.user!.id;
  check(new Set(v.rows.map((x) => x.candidateId)).size === v.rows.length, 'DUPLICATE_ROW');
  const result = await write(req, v, async (tx, a) => {
    const draft = found(await tx.inputDraft.findFirst({ where: { id: draftId, ownerId } }));
    check(draft.state === 'PENDING' && draft.expiresAt > new Date(), 'DRAFT_CLOSED');
    const candidates = z.array(stored).parse(draft.validatedCandidates);
    const refs = [];
    for (const row of v.rows) {
      const c = found(candidates.find((x) => x.candidateId === row.candidateId));
      check(c.sourceStatus !== 'BLOCKED', 'PAYMENT_NOT_CONFIRMED', 422);
      const t = row.transaction;
      const fingerprints = new Set(c.fingerprints);
      if (t.receiptId) {
        const file = found(
          await tx.receipt.findFirst({ where: { ownerId, id: t.receiptId, status: 'CONFIRMED' } }),
        );
        fingerprints.add(digest(ownerId, 'hash:' + found(file.contentHash)));
      }
      if (fingerprints.size)
        check(
          !(await tx.receiptFingerprint.count({ where: { ownerId, digest: { in: [...fingerprints] } } })),
          'DUPLICATE_RECEIPT',
        );
      if (!row.overridePossibleDuplicate)
        check(
          !(await tx.transaction.count({
            where: {
              ownerId,
              status: 'ACTIVE',
              type: t.kind,
              amountPaise: BigInt(t.amountPaise),
              effectiveDate: new Date(t.effectiveDate),
              merchant: t.merchant ?? undefined,
              method: t.paymentMethod,
            },
          })),
          'POSSIBLE_DUPLICATE',
        );
      const transactionId = await post(tx, a, t, draft.source === 'SCAN' ? 'SCAN' : 'AI');
      if (fingerprints.size)
        await tx.receiptFingerprint.createMany({
          data: [...fingerprints].map((digest) => ({ ownerId, digest, transactionId })),
        });
      refs.push(transactionId);
    }
    await tx.inputDraft.update({
      where: { id: draftId, ownerId },
      data: { state: 'CONFIRMED', validatedCandidates: [] },
    });
    return refs.join(',');
  });
  const refs = result.split(',');
  const rows = await db.transaction.findMany({ where: { ownerId, id: { in: refs } } });
  ok(
    res,
    refs.map((ref) => present(found(rows.find((t) => t.id === ref)))),
    201,
  );
});
r.delete('/input-drafts/:id', async (req, res) => {
  const ref = await write(
    req,
    {},
    async (tx, a) =>
      (
        await tx.inputDraft.update({
          where: { id: id.parse(req.params.id), ownerId: a.uid, state: 'PENDING' },
          data: { state: 'EXPIRED', validatedCandidates: [] },
        })
      ).id,
  );
  ok(res, { id: ref, status: 'EXPIRED' });
});
export default r;

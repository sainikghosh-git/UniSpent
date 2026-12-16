import type { Env } from '../config/env';
import type { PrismaClient } from '@prisma/client';

// getEnv validates staging origin, TLS and Auth separately. Never run on a parent branch.
export function checkWorkerTarget(env: Env) {
  const db = new URL(env.DATABASE_URL);
  const staging = env.NODE_ENV === 'staging';
  const host = staging ? 'ep-twilight-morning-bi3lrazb' : 'ep-royal-forest-bixbnngq';
  if (
    (!staging && env.NODE_ENV !== 'development') ||
    !['postgres:', 'postgresql:'].includes(db.protocol) ||
    db.hostname !== host + '-pooler.c-5.ap-southeast-1.aws.neon.tech' ||
    db.username !== 'unispent_api' || db.pathname !== '/neondb' ||
    db.searchParams.get('sslmode') !== 'verify-full' ||
    [...db.searchParams.keys()].some(key => !['sslmode', 'schema', 'channel_binding'].includes(key)
      || db.searchParams.getAll(key).length !== 1) ||
    (staging && (!env.NEON_STORAGE_SECRET_ACCESS_KEY || !env.NEON_STORAGE_ACCESS_KEY_ID ||
      env.NEON_STORAGE_ENDPOINT !== 'https://br-odd-salad-bitx6m07.storage.c-5.ap-southeast-1.aws.neon.tech'))
  ) throw Error('Unsupported job target');
}

export async function inspectJobs(db: PrismaClient) {
  // Count all journal lines, including original and reversal. No account data in logs.
  const [row] = await db.$queryRaw<{ invalid: bigint; failed: bigint; overdue: bigint; bytes: bigint; receipts: bigint; images: bigint; cleanup: bigint }[]>`
    SELECT (SELECT count(*) FROM (
      SELECT e.id FROM unispent."LedgerEntry" e
      LEFT JOIN unispent."LedgerPosting" p ON p."entryId" = e.id
      LEFT JOIN unispent."LedgerAccount" a ON p."accountId" = a.id
      GROUP BY e.id
      HAVING count(p.id) < 2 OR sum(p."signedPaise") <> 0
         OR bool_or(p."ownerId" IS DISTINCT FROM e."ownerId" OR a."ownerId" IS DISTINCT FROM e."ownerId")
    ) violations) AS invalid,
    count(*) FILTER (WHERE status='FAILED') AS failed,
    count(*) FILTER (WHERE status IN ('PROCESSING','PENDING')
      AND "nextAttempt" < now() - interval '15 minutes') AS overdue,
    (SELECT coalesce(sum(size), 0) FROM unispent."Receipt" WHERE "storageKey" IS NOT NULL) AS receipts,
    (SELECT count(*) FROM unispent."WishlistImage") AS images,
    (SELECT count(*) FROM unispent."WishlistImage" WHERE "deleteAfter" < now() - interval '1 hour')
      + (SELECT count(*) FROM unispent."Receipt" WHERE "transactionId" IS NULL AND "storageKey" IS NOT NULL
          AND "deleteAfter" < now() - interval '1 hour') AS cleanup,
    pg_database_size(current_database()) AS bytes
    FROM unispent."OutboxEvent" WHERE kind='NOTIFICATION'`;
  if (!row) throw Error('Missing job diagnostics');
  return { invalid: Number(row.invalid), failed: Number(row.failed), overdue: Number(row.overdue),
    databaseBytes: Number(row.bytes), trackedReceiptBytes: Number(row.receipts),
    wishlistImages: Number(row.images), overdueCleanup: Number(row.cleanup) };
}

// Operator budgets are optional. These figures cover only this branch's tracked records.
export function alerts(report: Awaited<ReturnType<typeof inspectJobs>>, limits: NodeJS.ProcessEnv) {
  const flags: string[] = [];
  if (report.invalid) flags.push('journal');
  if (report.overdue || report.failed) flags.push('delivery');
  if (report.overdueCleanup) flags.push('cleanup');
  for (const [key, value] of [
    ['JOB_DB_WARN_BYTES', report.databaseBytes],
    ['JOB_OBJECT_WARN_BYTES', report.trackedReceiptBytes + report.wishlistImages * 262144],
  ] as const) {
    const limit = limits[key];
    if (limit !== undefined && (!Number.isSafeInteger(Number(limit)) || Number(limit) <= value))
      flags.push(key);
  }
  return flags;
}

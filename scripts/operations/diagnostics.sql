-- Staging only. Run once as schema owner before provisioning the restricted reader.
-- Keep this schema exclusively for this view. Raw tables stay in unispent.
CREATE SCHEMA unispent_monitor;
REVOKE ALL ON SCHEMA unispent_monitor FROM PUBLIC;
CREATE VIEW unispent_monitor.metrics WITH (security_barrier = true) AS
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
    FROM unispent."OutboxEvent" WHERE kind='NOTIFICATION';
REVOKE ALL ON unispent_monitor.metrics FROM PUBLIC;

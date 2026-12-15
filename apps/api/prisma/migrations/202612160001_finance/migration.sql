-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "unispent"."TransactionType" ADD VALUE 'ADJUSTMENT';
ALTER TYPE "unispent"."TransactionType" ADD VALUE 'SHARED_EXPENSE';
ALTER TYPE "unispent"."TransactionType" ADD VALUE 'SETTLEMENT';

-- AlterEnum
ALTER TYPE "unispent"."ExportFormat" ADD VALUE 'JSON';

-- DropIndex
DROP INDEX "unispent"."Transaction_refundOf_key";

-- AlterTable
ALTER TABLE "unispent"."Preference" ADD COLUMN     "aiConsent" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "retainReceipts" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "unispent"."Wallet" ADD COLUMN     "version" INTEGER NOT NULL DEFAULT 1;

-- AlterTable
ALTER TABLE "unispent"."LedgerEntry" ADD COLUMN     "categoryId" TEXT,
ADD COLUMN     "walletId" TEXT;

-- AlterTable
ALTER TABLE "unispent"."Transaction" ADD COLUMN     "merchant" TEXT,
ADD COLUMN     "notes" TEXT;

-- AlterTable
ALTER TABLE "unispent"."TransactionRevision" ADD COLUMN     "snapshot" JSONB;

-- AlterTable
ALTER TABLE "unispent"."Favorite" ADD COLUMN     "template" JSONB;

-- AlterTable
ALTER TABLE "unispent"."AllowanceCycle" ADD COLUMN     "version" INTEGER NOT NULL DEFAULT 1;

-- AlterTable
ALTER TABLE "unispent"."Budget" ADD COLUMN     "archivedAt" TIMESTAMP(3),
ADD COLUMN     "carriedPaise" BIGINT NOT NULL DEFAULT 0,
ADD COLUMN     "version" INTEGER NOT NULL DEFAULT 1;

-- AlterTable
ALTER TABLE "unispent"."SavingsGoal" ADD COLUMN     "version" INTEGER NOT NULL DEFAULT 1;

-- AlterTable
ALTER TABLE "unispent"."RecurringRule" ADD COLUMN     "intervalDays" INTEGER,
ADD COLUMN     "label" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "version" INTEGER NOT NULL DEFAULT 1;

-- AlterTable
ALTER TABLE "unispent"."RecurringOccurrence" ADD COLUMN     "version" INTEGER NOT NULL DEFAULT 1;

-- AlterTable
ALTER TABLE "unispent"."Feedback" ADD COLUMN     "contactEmail" TEXT;

SET search_path = unispent, pg_catalog;
ALTER TABLE "LedgerAccount" ADD UNIQUE ("ownerId",id), ADD FOREIGN KEY ("ownerId") REFERENCES "Profile"(id);
ALTER TABLE "LedgerEntry" ADD UNIQUE ("ownerId",id), ADD FOREIGN KEY ("ownerId") REFERENCES "Profile"(id),
 ADD FOREIGN KEY ("ownerId","reversalOf") REFERENCES "LedgerEntry"("ownerId",id);
ALTER TABLE "LedgerPosting" ADD CHECK ("signedPaise"<>0),
 ADD FOREIGN KEY ("ownerId","entryId") REFERENCES "LedgerEntry"("ownerId",id),
 ADD FOREIGN KEY ("ownerId","accountId") REFERENCES "LedgerAccount"("ownerId",id);
ALTER TABLE "Wallet" ADD UNIQUE("userId",id), ADD FOREIGN KEY ("userId","accountId") REFERENCES "LedgerAccount"("ownerId",id);
ALTER TABLE "Category" ADD UNIQUE("userId",id);
ALTER TABLE "Transaction" ADD CHECK ("amountPaise" BETWEEN 1 AND 999999999999999), ADD UNIQUE("ownerId",id),
 ADD FOREIGN KEY ("ownerId","walletId") REFERENCES "Wallet"("userId",id),
 ADD FOREIGN KEY ("ownerId","destinationWalletId") REFERENCES "Wallet"("userId",id),
 ADD FOREIGN KEY ("ownerId","activeEntryId") REFERENCES "LedgerEntry"("ownerId",id),
 ADD FOREIGN KEY ("ownerId","categoryId") REFERENCES "Category"("userId",id),
 ADD FOREIGN KEY ("ownerId","refundOf") REFERENCES "Transaction"("ownerId",id);
ALTER TABLE "SavingsGoal" ADD UNIQUE ("ownerId",id), ADD CHECK ("targetPaise">0);
ALTER TABLE "SavingsContribution" ADD CHECK ("amountPaise">0),
 ADD FOREIGN KEY ("ownerId","goalId") REFERENCES "SavingsGoal"("ownerId",id),
 ADD FOREIGN KEY ("ownerId","walletId") REFERENCES "Wallet"("userId",id);
ALTER TABLE "AllowanceCycle" ADD CHECK ("endExclusive">"startDate");
CREATE UNIQUE INDEX one_active_cycle ON "AllowanceCycle" ("ownerId") WHERE status='ACTIVE';
DROP INDEX "Budget_ownerId_cycleId_categoryId_key";
CREATE UNIQUE INDEX one_live_budget ON "Budget" ("ownerId","cycleId","categoryId") NULLS NOT DISTINCT WHERE "archivedAt" IS NULL;
CREATE INDEX transaction_owner_status ON "Transaction" ("ownerId",status,type,"effectiveDate");
CREATE INDEX entry_owner_category ON "LedgerEntry" ("ownerId","categoryId","effectiveDate");
CREATE UNIQUE INDEX receipt_hash ON "Receipt" ("ownerId","contentHash") WHERE status='CONFIRMED';
CREATE UNIQUE INDEX receipt_reference ON "Receipt" ("ownerId","maskedRefHash") WHERE status='CONFIRMED';
CREATE FUNCTION unispent.check_entry() RETURNS trigger LANGUAGE plpgsql SET search_path=pg_catalog,unispent AS $$
BEGIN
 IF (SELECT count(DISTINCT "accountId")<2 OR sum("signedPaise")<>0 FROM "LedgerPosting" WHERE "entryId"=NEW.id)
 THEN RAISE EXCEPTION 'unbalanced journal' USING ERRCODE='23514'; END IF;
 IF NEW."reversalOf" IS NOT NULL AND (
   EXISTS (SELECT FROM "LedgerEntry" WHERE id=NEW."reversalOf" AND "reversalOf" IS NOT NULL) OR
   EXISTS (SELECT FROM "LedgerPosting" WHERE "entryId" IN (NEW.id,NEW."reversalOf") GROUP BY "accountId" HAVING sum("signedPaise")<>0))
 THEN RAISE EXCEPTION 'invalid reversal' USING ERRCODE='23514'; END IF;
 RETURN NULL;
END $$;
CREATE CONSTRAINT TRIGGER journal_balance AFTER INSERT ON "LedgerEntry" DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION unispent.check_entry();
CREATE FUNCTION unispent.new_entry_only() RETURNS trigger LANGUAGE plpgsql SET search_path=pg_catalog,unispent AS $$
BEGIN
 IF NOT EXISTS (SELECT FROM "LedgerEntry" WHERE id=NEW."entryId" AND xmin=pg_current_xact_id()::xid)
 THEN RAISE EXCEPTION 'journal sealed' USING ERRCODE='23514'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER sealed BEFORE INSERT ON "LedgerPosting" FOR EACH ROW EXECUTE FUNCTION unispent.new_entry_only();
REVOKE UPDATE, DELETE ON "LedgerEntry","LedgerPosting","LedgerAccount","TransactionRevision","SavingsContribution" FROM unispent_api;
REVOKE DELETE ON "Transaction","Wallet" FROM unispent_api;
RESET search_path;

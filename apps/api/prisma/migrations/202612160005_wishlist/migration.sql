BEGIN;
ALTER TABLE unispent."Profile" ADD COLUMN "setupDraft" JSONB;
CREATE TABLE unispent."WishlistImage" (
  id TEXT PRIMARY KEY,
  "ownerId" TEXT NOT NULL REFERENCES unispent."Profile"(id),
  "deleteAfter" TIMESTAMP(3),
  UNIQUE ("ownerId",id)
);
CREATE INDEX "WishlistImage_ownerId_deleteAfter_idx" ON unispent."WishlistImage" ("ownerId","deleteAfter");
GRANT SELECT,INSERT,UPDATE,DELETE ON unispent."WishlistImage" TO unispent_api;
ALTER TABLE unispent."SavingsGoal"
  ADD COLUMN "imageId" TEXT,
  ADD COLUMN priority TEXT CHECK(priority IN ('LOW','MEDIUM','HIGH')),
  ADD COLUMN "shoppingUrl" TEXT,
  ADD FOREIGN KEY ("ownerId","imageId") REFERENCES unispent."WishlistImage" ("ownerId",id);
ALTER TYPE unispent."NotificationType" ADD VALUE 'SAVINGS_GOAL';
ALTER TYPE unispent."NotificationType" ADD VALUE 'ACCOUNT_UPDATE';
COMMIT;

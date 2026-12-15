ALTER TYPE unispent."Theme" ADD VALUE IF NOT EXISTS 'SYSTEM';
ALTER TABLE unispent."Category" ADD COLUMN "version" INTEGER NOT NULL DEFAULT 1;
CREATE UNIQUE INDEX category_active_label_ci ON unispent."Category" ("userId", kind, lower(btrim(label))) WHERE "archivedAt" IS NULL;
CREATE UNIQUE INDEX profile_email_ci ON unispent."Profile" (lower(btrim(email)));
CREATE TABLE unispent."AuthThrottle" (
  bucket TEXT PRIMARY KEY,
  hits INTEGER NOT NULL,
  expires TIMESTAMPTZ NOT NULL
);
CREATE INDEX "AuthThrottle_expires_idx" ON unispent."AuthThrottle" (expires);
GRANT SELECT, INSERT, UPDATE, DELETE ON unispent."AuthThrottle" TO unispent_api;

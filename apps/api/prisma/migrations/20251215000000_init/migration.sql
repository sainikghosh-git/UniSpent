-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "unispent";

-- CreateEnum
CREATE TYPE "unispent"."ProfileStatus" AS ENUM ('ACTIVE', 'DELETION_PENDING', 'DISABLED');

-- CreateEnum
CREATE TYPE "unispent"."Theme" AS ENUM ('LIGHT', 'DARK');

-- CreateEnum
CREATE TYPE "unispent"."Lifestyle" AS ENUM ('DAY_SCHOLAR', 'HOSTELLER', 'PG', 'OTHER');

-- CreateEnum
CREATE TYPE "unispent"."WalletKind" AS ENUM ('CASH', 'BANK', 'STORED_VALUE');

-- CreateEnum
CREATE TYPE "unispent"."WalletStatus" AS ENUM ('ACTIVE', 'ARCHIVED');

-- CreateEnum
CREATE TYPE "unispent"."CategoryKind" AS ENUM ('EXPENSE', 'INCOME');

-- CreateEnum
CREATE TYPE "unispent"."LedgerAccountType" AS ENUM ('ASSET', 'LIABILITY', 'EXPENSE', 'INCOME', 'EQUITY');

-- CreateEnum
CREATE TYPE "unispent"."LedgerAccountPurpose" AS ENUM ('WALLET', 'RECEIVABLE', 'PAYABLE', 'CATEGORY', 'OPENING', 'ALLOWANCE_INCOME', 'SAVINGS_RESERVATION', 'SPLIT_RECEIVABLE', 'SPLIT_PAYABLE');

-- CreateEnum
CREATE TYPE "unispent"."LedgerEntryStatus" AS ENUM ('POSTED', 'REVERSED');

-- CreateEnum
CREATE TYPE "unispent"."TransactionType" AS ENUM ('EXPENSE', 'INCOME', 'REFUND', 'TRANSFER');

-- CreateEnum
CREATE TYPE "unispent"."PaymentMethod" AS ENUM ('UPI', 'CASH', 'CARD', 'BANK_TRANSFER', 'OTHER');

-- CreateEnum
CREATE TYPE "unispent"."TransactionSource" AS ENUM ('MANUAL', 'AI', 'SCAN', 'RECURRING', 'SPLIT');

-- CreateEnum
CREATE TYPE "unispent"."TransactionStatus" AS ENUM ('ACTIVE', 'REVERSED', 'ARCHIVED');

-- CreateEnum
CREATE TYPE "unispent"."AllowanceCadence" AS ENUM ('WEEKLY', 'MONTHLY', 'CUSTOM', 'IRREGULAR');

-- CreateEnum
CREATE TYPE "unispent"."CycleStatus" AS ENUM ('ACTIVE', 'CLOSED');

-- CreateEnum
CREATE TYPE "unispent"."SavingsGoalStatus" AS ENUM ('ACTIVE', 'COMPLETED', 'ARCHIVED');

-- CreateEnum
CREATE TYPE "unispent"."SavingsAction" AS ENUM ('RESERVE', 'RELEASE');

-- CreateEnum
CREATE TYPE "unispent"."RecurringType" AS ENUM ('EXPENSE', 'INCOME');

-- CreateEnum
CREATE TYPE "unispent"."RecurringCadence" AS ENUM ('DAILY', 'WEEKLY', 'MONTHLY', 'YEARLY', 'CUSTOM');

-- CreateEnum
CREATE TYPE "unispent"."RecurringStatus" AS ENUM ('ACTIVE', 'PAUSED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "unispent"."RecurringOccurrenceStatus" AS ENUM ('PLANNED', 'DUE', 'POSTED', 'SKIPPED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "unispent"."ReceiptStatus" AS ENUM ('PENDING', 'CONFIRMED', 'FAILED', 'EXPIRED');

-- CreateEnum
CREATE TYPE "unispent"."InputSource" AS ENUM ('MANUAL', 'AI', 'SCAN');

-- CreateEnum
CREATE TYPE "unispent"."InputDraftState" AS ENUM ('PENDING', 'CONFIRMED', 'EXPIRED');

-- CreateEnum
CREATE TYPE "unispent"."NotificationType" AS ENUM ('ALLOWANCE_RECEIVED', 'BUDGET_THRESHOLD', 'BILL_DUE', 'GROUP_UPDATE', 'WEEKLY_RECAP', 'SETTLEMENT_RECEIVED', 'SETTLEMENT_SENT');

-- CreateEnum
CREATE TYPE "unispent"."OutboxStatus" AS ENUM ('PENDING', 'PROCESSING', 'COMPLETED', 'FAILED');

-- CreateEnum
CREATE TYPE "unispent"."FeedbackType" AS ENUM ('BUG', 'FEATURE', 'GENERAL');

-- CreateEnum
CREATE TYPE "unispent"."FeedbackStatus" AS ENUM ('NEW', 'IN_PROGRESS', 'RESOLVED', 'CLOSED');

-- CreateEnum
CREATE TYPE "unispent"."ExportJobStatus" AS ENUM ('PENDING', 'PROCESSING', 'COMPLETED', 'FAILED');

-- CreateEnum
CREATE TYPE "unispent"."ExportFormat" AS ENUM ('PDF', 'CSV');

-- CreateEnum
CREATE TYPE "unispent"."DeletionJobStatus" AS ENUM ('PENDING', 'PROCESSING', 'COMPLETED', 'FAILED');

-- CreateTable
CREATE TABLE "unispent"."Profile" (
    "id" TEXT NOT NULL,
    "issuer" TEXT NOT NULL,
    "subject" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "displayName" TEXT,
    "emailVerified" BOOLEAN NOT NULL DEFAULT false,
    "status" "unispent"."ProfileStatus" NOT NULL DEFAULT 'ACTIVE',
    "onboardingCompletedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Profile_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "unispent"."Preference" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "timezone" TEXT NOT NULL DEFAULT 'Asia/Kolkata',
    "lifestyle" "unispent"."Lifestyle",
    "theme" "unispent"."Theme" NOT NULL DEFAULT 'LIGHT',
    "privacyMode" BOOLEAN NOT NULL DEFAULT false,
    "notifyAllowance" BOOLEAN NOT NULL DEFAULT true,
    "notifyBudget" BOOLEAN NOT NULL DEFAULT true,
    "notifyBills" BOOLEAN NOT NULL DEFAULT true,
    "notifyGroups" BOOLEAN NOT NULL DEFAULT true,
    "notifyWeekly" BOOLEAN NOT NULL DEFAULT true,
    "currency" TEXT NOT NULL DEFAULT 'INR',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Preference_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "unispent"."Wallet" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "kind" "unispent"."WalletKind" NOT NULL,
    "status" "unispent"."WalletStatus" NOT NULL DEFAULT 'ACTIVE',
    "accountId" TEXT NOT NULL,
    "includeInBudget" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Wallet_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "unispent"."Category" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "kind" "unispent"."CategoryKind" NOT NULL,
    "label" TEXT NOT NULL,
    "iconKey" TEXT,
    "color" TEXT,
    "archivedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Category_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "unispent"."LedgerAccount" (
    "id" TEXT NOT NULL,
    "ownerId" TEXT NOT NULL,
    "type" "unispent"."LedgerAccountType" NOT NULL,
    "purpose" "unispent"."LedgerAccountPurpose" NOT NULL,
    "referenceId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "LedgerAccount_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "unispent"."LedgerEntry" (
    "id" TEXT NOT NULL,
    "ownerId" TEXT NOT NULL,
    "eventType" TEXT NOT NULL,
    "sourceId" TEXT,
    "effectiveDate" TIMESTAMP(3) NOT NULL,
    "occurredAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "reversalOf" TEXT,
    "correlationId" TEXT,
    "status" "unispent"."LedgerEntryStatus" NOT NULL DEFAULT 'POSTED',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "LedgerEntry_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "unispent"."LedgerPosting" (
    "id" TEXT NOT NULL,
    "entryId" TEXT NOT NULL,
    "ownerId" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "signedPaise" BIGINT NOT NULL,

    CONSTRAINT "LedgerPosting_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "unispent"."BalanceProjection" (
    "id" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "ownerId" TEXT NOT NULL,
    "signedBalancePaise" BIGINT NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 0,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "BalanceProjection_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "unispent"."Transaction" (
    "id" TEXT NOT NULL,
    "ownerId" TEXT NOT NULL,
    "type" "unispent"."TransactionType" NOT NULL,
    "walletId" TEXT NOT NULL,
    "destinationWalletId" TEXT,
    "categoryId" TEXT,
    "amountPaise" BIGINT NOT NULL,
    "effectiveDate" TIMESTAMP(3) NOT NULL,
    "description" TEXT,
    "method" "unispent"."PaymentMethod" NOT NULL,
    "source" "unispent"."TransactionSource" NOT NULL DEFAULT 'MANUAL',
    "refundOf" TEXT,
    "activeEntryId" TEXT,
    "status" "unispent"."TransactionStatus" NOT NULL DEFAULT 'ACTIVE',
    "version" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Transaction_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "unispent"."TransactionRevision" (
    "id" TEXT NOT NULL,
    "transactionId" TEXT NOT NULL,
    "ownerId" TEXT NOT NULL,
    "version" INTEGER NOT NULL,
    "priorEntryId" TEXT,
    "replacementEntryId" TEXT,
    "reason" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "TransactionRevision_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "unispent"."Favorite" (
    "id" TEXT NOT NULL,
    "ownerId" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "kind" "unispent"."TransactionType" NOT NULL,
    "walletId" TEXT NOT NULL,
    "categoryId" TEXT,
    "amountPaise" BIGINT NOT NULL,
    "method" "unispent"."PaymentMethod" NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Favorite_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "unispent"."AllowanceCycle" (
    "id" TEXT NOT NULL,
    "ownerId" TEXT NOT NULL,
    "startDate" TIMESTAMP(3) NOT NULL,
    "endExclusive" TIMESTAMP(3) NOT NULL,
    "nextAllowanceDate" TIMESTAMP(3),
    "expectedPaise" BIGINT,
    "cadence" "unispent"."AllowanceCadence" NOT NULL,
    "carryover" BOOLEAN NOT NULL DEFAULT false,
    "status" "unispent"."CycleStatus" NOT NULL DEFAULT 'ACTIVE',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AllowanceCycle_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "unispent"."Budget" (
    "id" TEXT NOT NULL,
    "ownerId" TEXT NOT NULL,
    "cycleId" TEXT NOT NULL,
    "categoryId" TEXT,
    "limitPaise" BIGINT NOT NULL,
    "alertThreshold" INTEGER NOT NULL DEFAULT 80,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Budget_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "unispent"."SavingsGoal" (
    "id" TEXT NOT NULL,
    "ownerId" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "targetPaise" BIGINT NOT NULL,
    "targetDate" TIMESTAMP(3),
    "status" "unispent"."SavingsGoalStatus" NOT NULL DEFAULT 'ACTIVE',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SavingsGoal_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "unispent"."SavingsContribution" (
    "id" TEXT NOT NULL,
    "ownerId" TEXT NOT NULL,
    "goalId" TEXT NOT NULL,
    "walletId" TEXT NOT NULL,
    "amountPaise" BIGINT NOT NULL,
    "action" "unispent"."SavingsAction" NOT NULL,
    "idempotencyRef" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SavingsContribution_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "unispent"."RecurringRule" (
    "id" TEXT NOT NULL,
    "ownerId" TEXT NOT NULL,
    "type" "unispent"."RecurringType" NOT NULL,
    "walletId" TEXT NOT NULL,
    "categoryId" TEXT,
    "amountPaise" BIGINT NOT NULL,
    "cadence" "unispent"."RecurringCadence" NOT NULL,
    "anchorDate" TIMESTAMP(3) NOT NULL,
    "timezone" TEXT NOT NULL DEFAULT 'Asia/Kolkata',
    "autoPost" BOOLEAN NOT NULL DEFAULT false,
    "status" "unispent"."RecurringStatus" NOT NULL DEFAULT 'ACTIVE',
    "nextDue" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "RecurringRule_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "unispent"."RecurringOccurrence" (
    "id" TEXT NOT NULL,
    "ownerId" TEXT NOT NULL,
    "ruleId" TEXT NOT NULL,
    "dueDate" TIMESTAMP(3) NOT NULL,
    "scheduledPaise" BIGINT NOT NULL,
    "status" "unispent"."RecurringOccurrenceStatus" NOT NULL DEFAULT 'PLANNED',
    "transactionId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "RecurringOccurrence_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "unispent"."Receipt" (
    "id" TEXT NOT NULL,
    "ownerId" TEXT NOT NULL,
    "transactionId" TEXT,
    "storageKey" TEXT,
    "mediaType" TEXT NOT NULL,
    "size" INTEGER NOT NULL,
    "contentHash" TEXT,
    "maskedRefHash" TEXT,
    "status" "unispent"."ReceiptStatus" NOT NULL DEFAULT 'PENDING',
    "deleteAfter" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Receipt_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "unispent"."InputDraft" (
    "id" TEXT NOT NULL,
    "ownerId" TEXT NOT NULL,
    "source" "unispent"."InputSource" NOT NULL,
    "validatedCandidates" JSONB NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "state" "unispent"."InputDraftState" NOT NULL DEFAULT 'PENDING',
    "confirmKey" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "InputDraft_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "unispent"."Notification" (
    "id" TEXT NOT NULL,
    "ownerId" TEXT NOT NULL,
    "type" "unispent"."NotificationType" NOT NULL,
    "dedupeKey" TEXT NOT NULL,
    "payload" JSONB NOT NULL,
    "readAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Notification_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "unispent"."OutboxEvent" (
    "id" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "aggregateId" TEXT NOT NULL,
    "payload" JSONB NOT NULL,
    "status" "unispent"."OutboxStatus" NOT NULL DEFAULT 'PENDING',
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "nextAttempt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "OutboxEvent_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "unispent"."AiUsage" (
    "id" TEXT NOT NULL,
    "ownerId" TEXT NOT NULL,
    "quotaBucket" TEXT NOT NULL,
    "requestCount" INTEGER NOT NULL DEFAULT 0,
    "tokenEstimate" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AiUsage_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "unispent"."IdempotencyKey" (
    "id" TEXT NOT NULL,
    "ownerId" TEXT NOT NULL,
    "operation" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "requestHash" TEXT NOT NULL,
    "resultRef" TEXT,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "IdempotencyKey_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "unispent"."AuditEvent" (
    "id" TEXT NOT NULL,
    "actorId" TEXT,
    "eventType" TEXT NOT NULL,
    "targetId" TEXT,
    "requestId" TEXT NOT NULL,
    "outcome" TEXT NOT NULL,
    "redactedMetadata" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AuditEvent_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "unispent"."Feedback" (
    "id" TEXT NOT NULL,
    "ownerId" TEXT,
    "type" "unispent"."FeedbackType" NOT NULL,
    "message" TEXT NOT NULL,
    "status" "unispent"."FeedbackStatus" NOT NULL DEFAULT 'NEW',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Feedback_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "unispent"."ExportJob" (
    "id" TEXT NOT NULL,
    "ownerId" TEXT NOT NULL,
    "status" "unispent"."ExportJobStatus" NOT NULL DEFAULT 'PENDING',
    "format" "unispent"."ExportFormat" NOT NULL,
    "dateRange" JSONB NOT NULL,
    "objectKey" TEXT,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ExportJob_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "unispent"."DeletionJob" (
    "id" TEXT NOT NULL,
    "ownerId" TEXT NOT NULL,
    "status" "unispent"."DeletionJobStatus" NOT NULL DEFAULT 'PENDING',
    "policyVersion" TEXT NOT NULL,
    "requestedAt" TIMESTAMP(3) NOT NULL,
    "completedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "DeletionJob_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Profile_subject_key" ON "unispent"."Profile"("subject");

-- CreateIndex
CREATE UNIQUE INDEX "Profile_email_key" ON "unispent"."Profile"("email");

-- CreateIndex
CREATE INDEX "Profile_email_idx" ON "unispent"."Profile"("email");

-- CreateIndex
CREATE INDEX "Profile_status_idx" ON "unispent"."Profile"("status");

-- CreateIndex
CREATE UNIQUE INDEX "Preference_userId_key" ON "unispent"."Preference"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "Wallet_accountId_key" ON "unispent"."Wallet"("accountId");

-- CreateIndex
CREATE INDEX "Wallet_userId_status_idx" ON "unispent"."Wallet"("userId", "status");

-- CreateIndex
CREATE INDEX "Wallet_accountId_idx" ON "unispent"."Wallet"("accountId");

-- CreateIndex
CREATE INDEX "Category_userId_kind_idx" ON "unispent"."Category"("userId", "kind");

-- CreateIndex
CREATE INDEX "Category_archivedAt_idx" ON "unispent"."Category"("archivedAt");

-- CreateIndex
CREATE UNIQUE INDEX "Category_userId_kind_label_key" ON "unispent"."Category"("userId", "kind", "label") WHERE ("archivedAt" IS NULL);

-- CreateIndex
CREATE INDEX "LedgerAccount_ownerId_idx" ON "unispent"."LedgerAccount"("ownerId");

-- CreateIndex
CREATE UNIQUE INDEX "LedgerAccount_ownerId_type_purpose_referenceId_key" ON "unispent"."LedgerAccount"("ownerId", "type", "purpose", "referenceId");

-- CreateIndex
CREATE UNIQUE INDEX "LedgerEntry_reversalOf_key" ON "unispent"."LedgerEntry"("reversalOf");

-- CreateIndex
CREATE INDEX "LedgerEntry_ownerId_effectiveDate_id_idx" ON "unispent"."LedgerEntry"("ownerId", "effectiveDate", "id");

-- CreateIndex
CREATE INDEX "LedgerEntry_reversalOf_idx" ON "unispent"."LedgerEntry"("reversalOf");

-- CreateIndex
CREATE INDEX "LedgerEntry_correlationId_idx" ON "unispent"."LedgerEntry"("correlationId");

-- CreateIndex
CREATE INDEX "LedgerPosting_entryId_idx" ON "unispent"."LedgerPosting"("entryId");

-- CreateIndex
CREATE INDEX "LedgerPosting_accountId_idx" ON "unispent"."LedgerPosting"("accountId");

-- CreateIndex
CREATE INDEX "LedgerPosting_ownerId_idx" ON "unispent"."LedgerPosting"("ownerId");

-- CreateIndex
CREATE UNIQUE INDEX "BalanceProjection_accountId_key" ON "unispent"."BalanceProjection"("accountId");

-- CreateIndex
CREATE INDEX "BalanceProjection_ownerId_idx" ON "unispent"."BalanceProjection"("ownerId");

-- CreateIndex
CREATE UNIQUE INDEX "Transaction_refundOf_key" ON "unispent"."Transaction"("refundOf");

-- CreateIndex
CREATE UNIQUE INDEX "Transaction_activeEntryId_key" ON "unispent"."Transaction"("activeEntryId");

-- CreateIndex
CREATE INDEX "Transaction_ownerId_effectiveDate_id_idx" ON "unispent"."Transaction"("ownerId", "effectiveDate", "id");

-- CreateIndex
CREATE INDEX "Transaction_walletId_effectiveDate_idx" ON "unispent"."Transaction"("walletId", "effectiveDate");

-- CreateIndex
CREATE INDEX "Transaction_categoryId_effectiveDate_idx" ON "unispent"."Transaction"("categoryId", "effectiveDate");

-- CreateIndex
CREATE INDEX "Transaction_refundOf_idx" ON "unispent"."Transaction"("refundOf");

-- CreateIndex
CREATE INDEX "TransactionRevision_ownerId_idx" ON "unispent"."TransactionRevision"("ownerId");

-- CreateIndex
CREATE UNIQUE INDEX "TransactionRevision_transactionId_version_key" ON "unispent"."TransactionRevision"("transactionId", "version");

-- CreateIndex
CREATE INDEX "Favorite_ownerId_idx" ON "unispent"."Favorite"("ownerId");

-- CreateIndex
CREATE INDEX "AllowanceCycle_ownerId_startDate_idx" ON "unispent"."AllowanceCycle"("ownerId", "startDate");

-- CreateIndex
CREATE INDEX "AllowanceCycle_status_idx" ON "unispent"."AllowanceCycle"("status");

-- CreateIndex
CREATE INDEX "Budget_ownerId_idx" ON "unispent"."Budget"("ownerId");

-- CreateIndex
CREATE UNIQUE INDEX "Budget_ownerId_cycleId_categoryId_key" ON "unispent"."Budget"("ownerId", "cycleId", "categoryId");

-- CreateIndex
CREATE INDEX "SavingsGoal_ownerId_status_idx" ON "unispent"."SavingsGoal"("ownerId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "SavingsContribution_idempotencyRef_key" ON "unispent"."SavingsContribution"("idempotencyRef");

-- CreateIndex
CREATE INDEX "SavingsContribution_ownerId_idx" ON "unispent"."SavingsContribution"("ownerId");

-- CreateIndex
CREATE INDEX "SavingsContribution_goalId_idx" ON "unispent"."SavingsContribution"("goalId");

-- CreateIndex
CREATE INDEX "SavingsContribution_walletId_idx" ON "unispent"."SavingsContribution"("walletId");

-- CreateIndex
CREATE INDEX "SavingsContribution_idempotencyRef_idx" ON "unispent"."SavingsContribution"("idempotencyRef");

-- CreateIndex
CREATE INDEX "RecurringRule_ownerId_status_idx" ON "unispent"."RecurringRule"("ownerId", "status");

-- CreateIndex
CREATE INDEX "RecurringRule_nextDue_idx" ON "unispent"."RecurringRule"("nextDue");

-- CreateIndex
CREATE UNIQUE INDEX "RecurringOccurrence_transactionId_key" ON "unispent"."RecurringOccurrence"("transactionId");

-- CreateIndex
CREATE INDEX "RecurringOccurrence_ownerId_dueDate_idx" ON "unispent"."RecurringOccurrence"("ownerId", "dueDate");

-- CreateIndex
CREATE INDEX "RecurringOccurrence_status_idx" ON "unispent"."RecurringOccurrence"("status");

-- CreateIndex
CREATE UNIQUE INDEX "RecurringOccurrence_ruleId_dueDate_key" ON "unispent"."RecurringOccurrence"("ruleId", "dueDate");

-- CreateIndex
CREATE UNIQUE INDEX "Receipt_transactionId_key" ON "unispent"."Receipt"("transactionId");

-- CreateIndex
CREATE UNIQUE INDEX "Receipt_storageKey_key" ON "unispent"."Receipt"("storageKey");

-- CreateIndex
CREATE INDEX "Receipt_ownerId_createdAt_idx" ON "unispent"."Receipt"("ownerId", "createdAt");

-- CreateIndex
CREATE INDEX "Receipt_storageKey_idx" ON "unispent"."Receipt"("storageKey");

-- CreateIndex
CREATE INDEX "Receipt_contentHash_idx" ON "unispent"."Receipt"("contentHash");

-- CreateIndex
CREATE INDEX "Receipt_maskedRefHash_idx" ON "unispent"."Receipt"("maskedRefHash");

-- CreateIndex
CREATE UNIQUE INDEX "InputDraft_confirmKey_key" ON "unispent"."InputDraft"("confirmKey");

-- CreateIndex
CREATE INDEX "InputDraft_ownerId_state_idx" ON "unispent"."InputDraft"("ownerId", "state");

-- CreateIndex
CREATE INDEX "InputDraft_expiresAt_idx" ON "unispent"."InputDraft"("expiresAt");

-- CreateIndex
CREATE INDEX "Notification_ownerId_readAt_createdAt_idx" ON "unispent"."Notification"("ownerId", "readAt", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "Notification_ownerId_dedupeKey_key" ON "unispent"."Notification"("ownerId", "dedupeKey");

-- CreateIndex
CREATE INDEX "OutboxEvent_status_nextAttempt_idx" ON "unispent"."OutboxEvent"("status", "nextAttempt");

-- CreateIndex
CREATE INDEX "AiUsage_ownerId_idx" ON "unispent"."AiUsage"("ownerId");

-- CreateIndex
CREATE UNIQUE INDEX "AiUsage_ownerId_quotaBucket_key" ON "unispent"."AiUsage"("ownerId", "quotaBucket");

-- CreateIndex
CREATE INDEX "IdempotencyKey_expiresAt_idx" ON "unispent"."IdempotencyKey"("expiresAt");

-- CreateIndex
CREATE UNIQUE INDEX "IdempotencyKey_ownerId_operation_key_key" ON "unispent"."IdempotencyKey"("ownerId", "operation", "key");

-- CreateIndex
CREATE INDEX "AuditEvent_actorId_createdAt_idx" ON "unispent"."AuditEvent"("actorId", "createdAt");

-- CreateIndex
CREATE INDEX "AuditEvent_eventType_createdAt_idx" ON "unispent"."AuditEvent"("eventType", "createdAt");

-- CreateIndex
CREATE INDEX "Feedback_status_idx" ON "unispent"."Feedback"("status");

-- CreateIndex
CREATE INDEX "ExportJob_ownerId_status_idx" ON "unispent"."ExportJob"("ownerId", "status");

-- CreateIndex
CREATE INDEX "DeletionJob_ownerId_status_idx" ON "unispent"."DeletionJob"("ownerId", "status");

-- AddForeignKey
ALTER TABLE "unispent"."Preference" ADD CONSTRAINT "Preference_userId_fkey" FOREIGN KEY ("userId") REFERENCES "unispent"."Profile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "unispent"."Wallet" ADD CONSTRAINT "Wallet_userId_fkey" FOREIGN KEY ("userId") REFERENCES "unispent"."Profile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "unispent"."Category" ADD CONSTRAINT "Category_userId_fkey" FOREIGN KEY ("userId") REFERENCES "unispent"."Profile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "unispent"."LedgerPosting" ADD CONSTRAINT "LedgerPosting_entryId_fkey" FOREIGN KEY ("entryId") REFERENCES "unispent"."LedgerEntry"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "unispent"."LedgerPosting" ADD CONSTRAINT "LedgerPosting_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "unispent"."LedgerAccount"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "unispent"."Transaction" ADD CONSTRAINT "Transaction_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "unispent"."Profile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "unispent"."Transaction" ADD CONSTRAINT "Transaction_walletId_fkey" FOREIGN KEY ("walletId") REFERENCES "unispent"."Wallet"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "unispent"."Transaction" ADD CONSTRAINT "Transaction_destinationWalletId_fkey" FOREIGN KEY ("destinationWalletId") REFERENCES "unispent"."Wallet"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "unispent"."Transaction" ADD CONSTRAINT "Transaction_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "unispent"."Category"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "unispent"."Transaction" ADD CONSTRAINT "Transaction_refundOf_fkey" FOREIGN KEY ("refundOf") REFERENCES "unispent"."Transaction"("id") ON DELETE NO ACTION ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "unispent"."TransactionRevision" ADD CONSTRAINT "TransactionRevision_transactionId_fkey" FOREIGN KEY ("transactionId") REFERENCES "unispent"."Transaction"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "unispent"."Favorite" ADD CONSTRAINT "Favorite_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "unispent"."Profile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "unispent"."Favorite" ADD CONSTRAINT "Favorite_walletId_fkey" FOREIGN KEY ("walletId") REFERENCES "unispent"."Wallet"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "unispent"."Favorite" ADD CONSTRAINT "Favorite_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "unispent"."Category"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "unispent"."AllowanceCycle" ADD CONSTRAINT "AllowanceCycle_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "unispent"."Profile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "unispent"."Budget" ADD CONSTRAINT "Budget_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "unispent"."Profile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "unispent"."Budget" ADD CONSTRAINT "Budget_cycleId_fkey" FOREIGN KEY ("cycleId") REFERENCES "unispent"."AllowanceCycle"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "unispent"."Budget" ADD CONSTRAINT "Budget_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "unispent"."Category"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "unispent"."SavingsGoal" ADD CONSTRAINT "SavingsGoal_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "unispent"."Profile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "unispent"."SavingsContribution" ADD CONSTRAINT "SavingsContribution_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "unispent"."Profile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "unispent"."SavingsContribution" ADD CONSTRAINT "SavingsContribution_goalId_fkey" FOREIGN KEY ("goalId") REFERENCES "unispent"."SavingsGoal"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "unispent"."SavingsContribution" ADD CONSTRAINT "SavingsContribution_walletId_fkey" FOREIGN KEY ("walletId") REFERENCES "unispent"."Wallet"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "unispent"."RecurringRule" ADD CONSTRAINT "RecurringRule_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "unispent"."Profile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "unispent"."RecurringRule" ADD CONSTRAINT "RecurringRule_walletId_fkey" FOREIGN KEY ("walletId") REFERENCES "unispent"."Wallet"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "unispent"."RecurringRule" ADD CONSTRAINT "RecurringRule_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "unispent"."Category"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "unispent"."RecurringOccurrence" ADD CONSTRAINT "RecurringOccurrence_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "unispent"."Profile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "unispent"."RecurringOccurrence" ADD CONSTRAINT "RecurringOccurrence_ruleId_fkey" FOREIGN KEY ("ruleId") REFERENCES "unispent"."RecurringRule"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "unispent"."RecurringOccurrence" ADD CONSTRAINT "RecurringOccurrence_transactionId_fkey" FOREIGN KEY ("transactionId") REFERENCES "unispent"."Transaction"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "unispent"."Receipt" ADD CONSTRAINT "Receipt_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "unispent"."Profile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "unispent"."Receipt" ADD CONSTRAINT "Receipt_transactionId_fkey" FOREIGN KEY ("transactionId") REFERENCES "unispent"."Transaction"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "unispent"."InputDraft" ADD CONSTRAINT "InputDraft_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "unispent"."Profile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "unispent"."Notification" ADD CONSTRAINT "Notification_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "unispent"."Profile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "unispent"."AuditEvent" ADD CONSTRAINT "AuditEvent_actorId_fkey" FOREIGN KEY ("actorId") REFERENCES "unispent"."Profile"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "unispent"."Feedback" ADD CONSTRAINT "Feedback_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "unispent"."Profile"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "unispent"."ExportJob" ADD CONSTRAINT "ExportJob_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "unispent"."Profile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "unispent"."DeletionJob" ADD CONSTRAINT "DeletionJob_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "unispent"."Profile"("id") ON DELETE CASCADE ON UPDATE CASCADE;


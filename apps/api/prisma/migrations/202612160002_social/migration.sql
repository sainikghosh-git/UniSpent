-- CreateTable
CREATE TABLE "unispent"."Connection" (
    "id" TEXT NOT NULL,
    "ownerId" TEXT NOT NULL,
    "peerId" TEXT,
    "label" TEXT NOT NULL,
    "archived" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Connection_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "unispent"."Invitation" (
    "id" TEXT NOT NULL,
    "sender" TEXT NOT NULL,
    "target" TEXT NOT NULL,
    "groupId" TEXT,
    "digest" TEXT NOT NULL,
    "expires" TIMESTAMP(3) NOT NULL,
    "state" TEXT NOT NULL DEFAULT 'PENDING',

    CONSTRAINT "Invitation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "unispent"."Circle" (
    "id" TEXT NOT NULL,
    "creator" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,
    "status" TEXT NOT NULL DEFAULT 'ACTIVE',

    CONSTRAINT "Circle_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "unispent"."Member" (
    "id" TEXT NOT NULL,
    "groupId" TEXT NOT NULL,
    "userId" TEXT,
    "guestId" TEXT,
    "label" TEXT NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "Member_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "unispent"."Bill" (
    "id" TEXT NOT NULL,
    "groupId" TEXT NOT NULL,
    "payerMemberId" TEXT NOT NULL,
    "effectiveDate" TIMESTAMP(3) NOT NULL,
    "amountPaise" BIGINT NOT NULL,
    "description" TEXT,
    "transactionId" TEXT NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,
    "status" TEXT NOT NULL DEFAULT 'ACTIVE',

    CONSTRAINT "Bill_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "unispent"."Share" (
    "id" TEXT NOT NULL,
    "billId" TEXT NOT NULL,
    "memberId" TEXT NOT NULL,
    "amountPaise" BIGINT NOT NULL,
    "paid" BIGINT NOT NULL DEFAULT 0,
    "status" TEXT NOT NULL,
    "entryId" TEXT,
    "reason" TEXT,

    CONSTRAINT "Share_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "unispent"."Settlement" (
    "id" TEXT NOT NULL,
    "groupId" TEXT NOT NULL,
    "payerMemberId" TEXT NOT NULL,
    "receiverMemberId" TEXT NOT NULL,
    "senderId" TEXT NOT NULL,
    "recipientId" TEXT NOT NULL,
    "walletId" TEXT NOT NULL,
    "receivedWalletId" TEXT,
    "amountPaise" BIGINT NOT NULL,
    "effectiveDate" TIMESTAMP(3) NOT NULL,
    "allocations" JSONB NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "version" INTEGER NOT NULL DEFAULT 1,
    "senderEntry" TEXT,
    "receiverEntry" TEXT,
    "reverseRequester" TEXT,

    CONSTRAINT "Settlement_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Connection_ownerId_peerId_key" ON "unispent"."Connection"("ownerId", "peerId");

-- CreateIndex
CREATE UNIQUE INDEX "Invitation_digest_key" ON "unispent"."Invitation"("digest");

-- CreateIndex
CREATE INDEX "Invitation_target_state_idx" ON "unispent"."Invitation"("target", "state");

-- CreateIndex
CREATE INDEX "Member_userId_idx" ON "unispent"."Member"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "Member_groupId_userId_key" ON "unispent"."Member"("groupId", "userId");

-- CreateIndex
CREATE UNIQUE INDEX "Member_groupId_guestId_key" ON "unispent"."Member"("groupId", "guestId");

-- CreateIndex
CREATE UNIQUE INDEX "Bill_transactionId_key" ON "unispent"."Bill"("transactionId");

-- CreateIndex
CREATE INDEX "Bill_groupId_effectiveDate_idx" ON "unispent"."Bill"("groupId", "effectiveDate");

-- CreateIndex
CREATE INDEX "Share_memberId_status_idx" ON "unispent"."Share"("memberId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "Share_billId_memberId_key" ON "unispent"."Share"("billId", "memberId");

-- CreateIndex
CREATE INDEX "Settlement_groupId_status_idx" ON "unispent"."Settlement"("groupId", "status");

-- AddForeignKey
ALTER TABLE "unispent"."Member" ADD CONSTRAINT "Member_groupId_fkey" FOREIGN KEY ("groupId") REFERENCES "unispent"."Circle"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "unispent"."Bill" ADD CONSTRAINT "Bill_groupId_fkey" FOREIGN KEY ("groupId") REFERENCES "unispent"."Circle"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "unispent"."Share" ADD CONSTRAINT "Share_billId_fkey" FOREIGN KEY ("billId") REFERENCES "unispent"."Bill"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "unispent"."Settlement" ADD CONSTRAINT "Settlement_groupId_fkey" FOREIGN KEY ("groupId") REFERENCES "unispent"."Circle"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE unispent."Member" ADD CHECK (("userId" IS NULL) <> ("guestId" IS NULL));
ALTER TABLE unispent."Share" ADD CHECK (paid>=0 AND paid<="amountPaise");
ALTER TABLE unispent."Settlement" ADD CHECK ("amountPaise">0 AND "senderId"<>"recipientId");
GRANT SELECT,INSERT,UPDATE ON unispent."Connection",unispent."Invitation",unispent."Member",unispent."Circle",unispent."Bill",unispent."Share",unispent."Settlement" TO unispent_api;

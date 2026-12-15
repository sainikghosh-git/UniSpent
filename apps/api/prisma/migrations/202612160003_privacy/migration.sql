SET search_path TO unispent;
CREATE TABLE "ReceiptFingerprint" (
 "ownerId" TEXT NOT NULL,
 digest TEXT NOT NULL,
 "transactionId" TEXT NOT NULL,
 PRIMARY KEY ("ownerId",digest),
 FOREIGN KEY ("ownerId","transactionId") REFERENCES "Transaction"("ownerId",id)
);
GRANT SELECT, INSERT ON "ReceiptFingerprint" TO unispent_api;
REVOKE UPDATE, DELETE ON "AuditEvent","IdempotencyKey" FROM unispent_api;
REVOKE DELETE ON "Profile","Receipt","InputDraft","DeletionJob","AllowanceCycle","Budget","RecurringRule","SavingsGoal" FROM unispent_api;
ALTER TABLE "Receipt" ADD FOREIGN KEY ("ownerId","transactionId") REFERENCES "Transaction"("ownerId",id);
ALTER TABLE "Member" ADD UNIQUE ("groupId",id), ADD FOREIGN KEY ("userId") REFERENCES "Profile"(id);
ALTER TABLE "Bill" ADD FOREIGN KEY ("groupId","payerMemberId") REFERENCES "Member"("groupId",id), ADD CHECK ("amountPaise">0);
ALTER TABLE "Settlement" ADD FOREIGN KEY ("groupId","payerMemberId") REFERENCES "Member"("groupId",id), ADD FOREIGN KEY ("groupId","receiverMemberId") REFERENCES "Member"("groupId",id);
ALTER TABLE "Share" ADD FOREIGN KEY ("memberId") REFERENCES "Member"(id);
CREATE INDEX invitation_sender ON "Invitation"(sender,state);
CREATE INDEX outbox_kind ON "OutboxEvent"(kind,status,"nextAttempt");

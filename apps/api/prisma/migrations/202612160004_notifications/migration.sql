ALTER TABLE unispent."Preference" ADD COLUMN "emailNotifications" BOOLEAN NOT NULL DEFAULT false;
CREATE UNIQUE INDEX once_per_notification ON unispent."OutboxEvent" ("aggregateId") WHERE kind='NOTIFICATION';
ALTER TABLE unispent."Budget" ADD FOREIGN KEY ("ownerId","categoryId") REFERENCES unispent."Category"("userId",id);
ALTER TABLE unispent."RecurringRule" ADD FOREIGN KEY ("ownerId","categoryId") REFERENCES unispent."Category"("userId",id), ADD FOREIGN KEY ("ownerId","walletId") REFERENCES unispent."Wallet"("userId",id);

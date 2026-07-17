-- AlterTable
ALTER TABLE "WelcomeThread"
ADD COLUMN "historyReplyCount" INTEGER,
ADD COLUMN "historyLatestReplyTs" TEXT,
ADD COLUMN "historySyncedAt" TIMESTAMP(3);

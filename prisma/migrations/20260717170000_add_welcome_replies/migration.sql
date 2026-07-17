-- CreateTable
CREATE TABLE "WelcomeReply" (
    "ts" TEXT NOT NULL,
    "threadTs" TEXT NOT NULL,
    "helperId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "WelcomeReply_pkey" PRIMARY KEY ("ts")
);

-- CreateIndex
CREATE INDEX "WelcomeReply_threadTs_createdAt_idx" ON "WelcomeReply"("threadTs", "createdAt");

-- CreateIndex
CREATE INDEX "WelcomeReply_threadTs_helperId_idx" ON "WelcomeReply"("threadTs", "helperId");

-- CreateIndex
CREATE INDEX "WelcomeInteraction_helperId_firstReplyAt_idx" ON "WelcomeInteraction"("helperId", "firstReplyAt");

-- Existing aggregate rows remain authoritative until Slack reports that the
-- thread changed and a per-reply snapshot can replace them.
ALTER TABLE "WelcomeThread"
ADD COLUMN "replyIdentitiesSyncedAt" TIMESTAMP(3);

-- Keep the database schema aligned with schema.prisma after backfilling existing chart rows.
ALTER TABLE "WelcomeChartState"
ALTER COLUMN "period" DROP DEFAULT;

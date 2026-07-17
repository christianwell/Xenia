-- AlterTable
ALTER TABLE "WelcomeChartState"
ADD COLUMN "period" TEXT NOT NULL DEFAULT 'all';

-- AlterPrimaryKey
ALTER TABLE "WelcomeChartState"
DROP CONSTRAINT "WelcomeChartState_pkey",
ADD CONSTRAINT "WelcomeChartState_pkey" PRIMARY KEY ("channelId", "period");

-- CreateTable
CREATE TABLE "WelcomeChartState" (
    "channelId" TEXT NOT NULL,
    "messageTs" TEXT NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "WelcomeChartState_pkey" PRIMARY KEY ("channelId")
);

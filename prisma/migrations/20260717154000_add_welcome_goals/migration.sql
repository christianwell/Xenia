-- CreateTable
CREATE TABLE "WelcomeGoal" (
    "userId" TEXT NOT NULL,
    "target" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "notifiedAt" TIMESTAMP(3),

    CONSTRAINT "WelcomeGoal_pkey" PRIMARY KEY ("userId")
);

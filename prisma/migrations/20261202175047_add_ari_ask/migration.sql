-- CreateEnum
CREATE TYPE "AriAskSource" AS ENUM ('ari', 'backup', 'quick');

-- CreateTable
CREATE TABLE "AriAsk" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "source" "AriAskSource" NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AriAsk_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "AriAsk_userId_createdAt_idx" ON "AriAsk"("userId", "createdAt");

-- AlterTable
ALTER TABLE "OutcomeReport" ADD COLUMN     "rejectionReason" TEXT,
ADD COLUMN     "reviewedBy" TEXT,
ADD COLUMN     "submitterHash" TEXT;

-- CreateIndex
CREATE INDEX "OutcomeReport_programId_submitterHash_createdAt_idx" ON "OutcomeReport"("programId", "submitterHash", "createdAt");

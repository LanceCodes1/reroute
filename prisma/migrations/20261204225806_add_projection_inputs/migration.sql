-- CreateEnum
CREATE TYPE "ProgramVerification" AS ENUM ('VERIFIED', 'UNVERIFIED');

-- CreateEnum
CREATE TYPE "PathType" AS ENUM ('PAID_PROGRAM', 'TRAINING', 'JOB');

-- CreateEnum
CREATE TYPE "ProgramFormat" AS ENUM ('IN_PERSON', 'ONLINE', 'HYBRID');

-- CreateEnum
CREATE TYPE "RequirementTag" AS ENUM ('GED', 'DRIVERS_LICENSE', 'OWN_CAR', 'BACKGROUND_CHECK', 'TB_TEST', 'LIFT_50', 'NIGHTS_WEEKENDS', 'EXPERIENCE_1Y', 'COUNTY_RESIDENT', 'GROUP_ELIGIBILITY', 'REFERRAL_REQUIRED', 'ID_DOCUMENTS');

-- AlterTable
ALTER TABLE "OutcomeReport" ADD COLUMN     "jobEndedMonth" INTEGER,
ADD COLUMN     "leftEarlyMonth" INTEGER;

-- AlterTable
ALTER TABLE "Program" ADD COLUMN     "credentialEarned" TEXT,
ADD COLUMN     "durationDays" INTEGER,
ADD COLUMN     "firstPayAfterDays" INTEGER,
ADD COLUMN     "format" "ProgramFormat",
ADD COLUMN     "hoursAfterPerWeek" INTEGER,
ADD COLUMN     "hoursPerWeek" INTEGER,
ADD COLUMN     "pathType" "PathType",
ADD COLUMN     "requirementTags" "RequirementTag"[],
ADD COLUMN     "rules" TEXT,
ADD COLUMN     "totalHours" INTEGER,
ADD COLUMN     "verificationStatus" "ProgramVerification" NOT NULL DEFAULT 'UNVERIFIED',
ADD COLUMN     "verifiedAt" TIMESTAMP(3),
ADD COLUMN     "wageAfterHighCents" INTEGER,
ADD COLUMN     "wageAfterLowCents" INTEGER,
ADD COLUMN     "whatYouDo" TEXT[],
ADD COLUMN     "yearlyGrowthBps" INTEGER;

-- AlterEnum
ALTER TYPE "ProgramStatus" ADD VALUE 'pending';

-- AlterTable
ALTER TABLE "Program" ADD COLUMN     "submittedBy" TEXT;


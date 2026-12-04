-- AlterTable
ALTER TABLE "Program" ALTER COLUMN "requirementTags" SET DEFAULT ARRAY[]::"RequirementTag"[],
ALTER COLUMN "whatYouDo" SET DEFAULT ARRAY[]::TEXT[];

-- Backfill: rows that existed when these columns were added hold NULL; give them empty lists.
-- Touches only those two columns, only where they are NULL. Nothing else changes.
UPDATE "Program" SET "requirementTags" = ARRAY[]::"RequirementTag"[] WHERE "requirementTags" IS NULL;
UPDATE "Program" SET "whatYouDo" = ARRAY[]::TEXT[] WHERE "whatYouDo" IS NULL;

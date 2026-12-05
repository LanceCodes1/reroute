import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";
import { SEED_PROGRAMS, SEED_REPORTS } from "../src/data/seedData";
import { runSeed } from "../src/lib/seedGuard";

// `npx prisma db seed` — ONLY for an empty database. Production shares this database, so if any Program row
// exists it refuses and writes nothing (exit code 1). Insert-only: it can never overwrite or delete a row.
// To add sample data to a database that already has programs, use prisma/fill-projection.ts (dry run first).

// Seed with the direct (unpooled) URL like migrations do; fall back to the pooled one.
const connectionString = process.env.DIRECT_URL ?? process.env.DATABASE_URL;
if (!connectionString) {
  throw new Error("DIRECT_URL or DATABASE_URL is not set. Add one to .env (never commit that file).");
}

const prisma = new PrismaClient({ adapter: new PrismaPg(connectionString) });

async function main() {
  // The count and the inserts share one transaction, so a failed insert leaves nothing behind. The count doesn't
  // lock the table: on an EMPTY database, a program created mid-seed would end up next to the sample rows
  // (never overwritten, since inserts skip duplicates).
  const result = await prisma.$transaction(
    (tx) =>
      runSeed(
        {
          countPrograms: () => tx.program.count(),
          // createMany + skipDuplicates = INSERT ... ON CONFLICT DO NOTHING: existing rows are never touched.
          insertPrograms: async (rows) => (await tx.program.createMany({ data: rows, skipDuplicates: true })).count,
          insertReports: async (rows) => (await tx.outcomeReport.createMany({ data: rows, skipDuplicates: true })).count,
        },
        SEED_PROGRAMS,
        SEED_REPORTS,
      ),
    { timeout: 30_000 },
  );

  if (!result.seeded) {
    console.error(result.message);
    process.exitCode = 1;
    return;
  }
  console.log(`Seeded ${result.programs} sample programs and ${result.reports} sample reports into an empty database.`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());

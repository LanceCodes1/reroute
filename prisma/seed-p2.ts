// P2: insert the 5 new sample programs and their reports if missing. Never updates or deletes.
// Dry run by default (read-only); pass --apply to write. Production shares this database.
import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";
import { P2_PROGRAMS, P2_REPORTS } from "../src/data/seedData";

const apply = process.argv.includes("--apply");
const connectionString = process.env.DIRECT_URL ?? process.env.DATABASE_URL;
if (!connectionString) throw new Error("DIRECT_URL or DATABASE_URL is not set.");
const prisma = new PrismaClient({ adapter: new PrismaPg(connectionString) });

async function main() {
  const haveP = new Set(
    (await prisma.program.findMany({ where: { id: { in: P2_PROGRAMS.map((p) => p.id) } }, select: { id: true } })).map(
      (r) => r.id,
    ),
  );
  const haveR = new Set(
    (
      await prisma.outcomeReport.findMany({ where: { id: { in: P2_REPORTS.map((r) => r.id) } }, select: { id: true } })
    ).map((r) => r.id),
  );
  const newP = P2_PROGRAMS.filter((p) => !haveP.has(p.id));
  const newR = P2_REPORTS.filter((r) => !haveR.has(r.id));

  console.log(`Programs: ${newP.length} to insert, ${haveP.size} already present (untouched)`);
  console.log(`Reports:  ${newR.length} to insert, ${haveR.size} already present (untouched)`);
  newP.forEach((p) => console.log(`  + ${p.id}`));

  if (!apply) {
    console.log("Dry run: nothing written. Re-run with --apply.");
    return;
  }

  // createMany + skipDuplicates = INSERT ... ON CONFLICT DO NOTHING: existing rows are never updated.
  // Programs first (reports point at them), in one transaction so a failure leaves nothing half-done.
  const [programs, reports] = await prisma.$transaction([
    prisma.program.createMany({ data: newP, skipDuplicates: true }),
    prisma.outcomeReport.createMany({ data: newR, skipDuplicates: true }),
  ]);
  console.log(`Inserted ${programs.count} programs and ${reports.count} reports.`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());

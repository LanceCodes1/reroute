// Data fill: give every sample program its fictional Path Builder inputs. Production shares this database.
// - Existing sample programs and reports: writes ONLY columns that are still empty (null or an empty list),
//   decided by planFill. Never overwrites, never deletes.
// - New programs (data fill + P4) and their reports: insert-if-missing by fixed id.
// Dry run by default (prints exactly what it would set, read-only). --apply writes it all in one transaction.
import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient, type Prisma } from "../src/generated/prisma/client";
import { P3_PROGRAMS, P3_REPORTS, P4_PROGRAMS, P4_REPORTS, PROJECTION_INPUTS, SEED_PROGRAMS, SEED_REPORTS } from "../src/data/seedData";
import { planFill, type FillRow } from "../src/lib/fillPlan";

const apply = process.argv.includes("--apply");
const connectionString = process.env.DIRECT_URL ?? process.env.DATABASE_URL;
if (!connectionString) throw new Error("DIRECT_URL or DATABASE_URL is not set.");
const prisma = new PrismaClient({ adapter: new PrismaPg(connectionString) });

type Tx = Prisma.TransactionClient | PrismaClient;

// Programs added by a batch (data fill, P4) are inserted whole; everything else is filled column by column.
const NEW_PROGRAMS = [...P3_PROGRAMS, ...P4_PROGRAMS];
const NEW_REPORTS = [...P3_REPORTS, ...P4_REPORTS];
const newIds = new Set(NEW_PROGRAMS.map((p) => p.id));
const fillIds = Object.keys(PROJECTION_INPUTS).filter((id) => !newIds.has(id));
const programFields = [...new Set(Object.values(PROJECTION_INPUTS).flatMap((inputs) => Object.keys(inputs)))];
const stopReports = SEED_REPORTS.filter(
  (r) => !newIds.has(r.programId) && (r.leftEarlyMonth !== null || r.jobEndedMonth !== null),
);

const show = (v: unknown) => (v instanceof Date ? v.toISOString() : JSON.stringify(v));
const describe = (data: FillRow) => Object.entries(data).map(([k, v]) => `${k}=${show(v)}`).join(", ");

// Everything the fill would do, read from the database as it is right now.
async function plan(db: Tx) {
  const select = Object.fromEntries([["id", true], ...programFields.map((f) => [f, true])]) as Prisma.ProgramSelect;
  const rows = (await db.program.findMany({ where: { id: { in: fillIds }, isSample: true }, select })) as unknown as FillRow[];
  const programUpdates = rows
    .map((row) => {
      const desired = PROJECTION_INPUTS[row.id as string] as FillRow;
      return { id: row.id as string, data: planFill(row, desired) };
    })
    .filter((u) => Object.keys(u.data).length > 0);
  const found = new Set(rows.map((r) => r.id as string));
  const missingPrograms = fillIds.filter((id) => !found.has(id));
  const unchangedPrograms = rows.length - programUpdates.length;

  const reportRows = await db.outcomeReport.findMany({
    where: { id: { in: stopReports.map((r) => r.id) }, isSample: true },
    select: { id: true, jobWithin90Days: true, leftEarlyMonth: true, jobEndedMonth: true },
  });
  const reportUpdates = reportRows
    .map((row) => {
      const seed = stopReports.find((r) => r.id === row.id)!;
      // One report, one stop: skip if the row's job answer changed, or it already carries the other stop field.
      if (row.jobWithin90Days !== seed.jobWithin90Days) return { id: row.id, data: {} };
      if (seed.leftEarlyMonth !== null && row.jobEndedMonth !== null) return { id: row.id, data: {} };
      if (seed.jobEndedMonth !== null && row.leftEarlyMonth !== null) return { id: row.id, data: {} };
      const data = planFill(
        { leftEarlyMonth: row.leftEarlyMonth, jobEndedMonth: row.jobEndedMonth },
        { leftEarlyMonth: seed.leftEarlyMonth, jobEndedMonth: seed.jobEndedMonth },
      );
      return { id: row.id, data };
    })
    .filter((u) => Object.keys(u.data).length > 0);

  const existingNew = new Set(
    (await db.program.findMany({ where: { id: { in: [...newIds] } }, select: { id: true } })).map((r) => r.id),
  );
  const newPrograms = SEED_PROGRAMS.filter((p) => newIds.has(p.id) && !existingNew.has(p.id));
  const existingNewReports = new Set(
    (await db.outcomeReport.findMany({ where: { id: { in: NEW_REPORTS.map((r) => r.id) } }, select: { id: true } })).map(
      (r) => r.id,
    ),
  );
  const newReports = NEW_REPORTS.filter((r) => !existingNewReports.has(r.id));

  return { programUpdates, unchangedPrograms, missingPrograms, reportUpdates, newPrograms, newReports };
}

function print(p: Awaited<ReturnType<typeof plan>>) {
  console.log(`Existing programs to fill: ${p.programUpdates.length} (${p.unchangedPrograms} already filled, untouched)`);
  for (const u of p.programUpdates) console.log(`  ~ ${u.id}: ${describe(u.data)}`);
  for (const id of p.missingPrograms) console.log(`  ! ${id}: not in the database, skipped`);
  console.log(`Existing reports to give a stop: ${p.reportUpdates.length}`);
  for (const u of p.reportUpdates) console.log(`  ~ ${u.id}: ${describe(u.data)}`);
  console.log(`New programs to insert: ${p.newPrograms.length}`);
  for (const np of p.newPrograms) console.log(`  + ${np.id} (${np.name})`);
  console.log(`New reports to insert: ${p.newReports.length}`);
}

async function main() {
  if (!apply) {
    print(await plan(prisma));
    console.log("Dry run: nothing written. Re-run with --apply.");
    return;
  }
  // Re-plan inside the transaction so it acts on the rows as they are at write time.
  await prisma.$transaction(async (tx) => {
    const p = await plan(tx);
    print(p);
    for (const u of p.programUpdates) await tx.program.update({ where: { id: u.id }, data: u.data as Prisma.ProgramUpdateInput });
    for (const u of p.reportUpdates) await tx.outcomeReport.update({ where: { id: u.id }, data: u.data });
    // createMany + skipDuplicates = INSERT ... ON CONFLICT DO NOTHING: existing rows are never touched.
    const programs = await tx.program.createMany({ data: p.newPrograms, skipDuplicates: true });
    const reports = await tx.outcomeReport.createMany({ data: p.newReports, skipDuplicates: true });
    console.log(
      `Applied: ${p.programUpdates.length} programs filled, ${p.reportUpdates.length} reports given a stop, ` +
        `${programs.count} programs and ${reports.count} reports inserted.`,
    );
  }, { timeout: 30_000 }); // ~40 sequential round trips; the 5 s default can expire on a cold connection
}

main()
  .catch((e) => {
    console.error(e instanceof Error ? e.message : e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());

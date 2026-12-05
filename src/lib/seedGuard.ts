import type { SeedProgram, SeedReport } from "@/data/seedData";

// Database access for seeding, injected so the guard is testable without a database.
export interface SeedDeps {
  countPrograms(): Promise<number>;
  insertPrograms(rows: SeedProgram[]): Promise<number>;
  insertReports(rows: SeedReport[]): Promise<number>;
}

export type SeedResult =
  | { seeded: false; programCount: number | null; message: string }
  | { seeded: true; programs: number; reports: number };

const SAFE_PATH = "To add sample data safely, use prisma/fill-projection.ts (dry run first).";

function refusal(programCount: number | null): SeedResult {
  const message =
    programCount === null
      ? `Refusing to seed: couldn't check whether the database is empty. ${SAFE_PATH}`
      : `Refusing to seed: the database already has ${programCount} ${programCount === 1 ? "program" : "programs"}. ` +
        `\`prisma db seed\` is only for an empty database. ${SAFE_PATH}`;
  return { seeded: false, programCount, message };
}

// Seeds only an empty database: any Program row (sample or not, active or retired) means refuse, with no writes.
// A count that errors or isn't a whole number ≥ 0 also refuses (fail closed). No override.
export async function runSeed(deps: SeedDeps, programs: SeedProgram[], reports: SeedReport[]): Promise<SeedResult> {
  let count: number;
  try {
    count = await deps.countPrograms();
  } catch {
    return refusal(null);
  }
  if (!Number.isInteger(count) || count < 0) return refusal(null);
  if (count > 0) return refusal(count);

  // Programs first: reports point at them. A failed program insert stops here (reports never run).
  const programsInserted = await deps.insertPrograms(programs);
  const reportsInserted = await deps.insertReports(reports);
  return { seeded: true, programs: programsInserted, reports: reportsInserted };
}

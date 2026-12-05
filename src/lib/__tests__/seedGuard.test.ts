import { describe, it, expect, vi } from "vitest";
import { SEED_PROGRAMS, SEED_REPORTS } from "@/data/seedData";
import { runSeed, type SeedDeps } from "@/lib/seedGuard";

// `prisma db seed` may only run on an empty database: any Program row (sample or not, active or retired)
// means refuse, with no writes. No override. Inserts are insert-only.

function makeDeps(count: number | (() => Promise<number>)) {
  const calls: string[] = [];
  const deps = {
    countPrograms: vi.fn(async () => {
      calls.push("count");
      return typeof count === "function" ? count() : count;
    }),
    insertPrograms: vi.fn(async (rows: unknown[]) => {
      calls.push("programs");
      return rows.length;
    }),
    insertReports: vi.fn(async (rows: unknown[]) => {
      calls.push("reports");
      return rows.length;
    }),
  } satisfies SeedDeps;
  return { deps, calls };
}

describe("runSeed: refuses on a database that already has programs", () => {
  it.each([1, 25, 1000])("1. %i program(s) → refuses, nothing is written", async (n) => {
    const { deps } = makeDeps(n);
    const r = await runSeed(deps, SEED_PROGRAMS, SEED_REPORTS);
    expect(r.seeded).toBe(false);
    expect(r).toMatchObject({ seeded: false, programCount: n });
    expect(deps.insertPrograms).not.toHaveBeenCalled();
    expect(deps.insertReports).not.toHaveBeenCalled();
  });

  it("2. the refusal names the count and points to the safe fill script", async () => {
    const { deps } = makeDeps(25);
    const r = await runSeed(deps, SEED_PROGRAMS, SEED_REPORTS);
    if (r.seeded) throw new Error("expected a refusal");
    expect(r.message).toContain("25 programs");
    expect(r.message).toContain("only for an empty database");
    expect(r.message).toContain("prisma/fill-projection.ts");
  });

  it("3. a single program reads '1 program', not '1 programs'", async () => {
    const { deps } = makeDeps(1);
    const r = await runSeed(deps, SEED_PROGRAMS, SEED_REPORTS);
    if (r.seeded) throw new Error("expected a refusal");
    expect(r.message).toContain("1 program.");
  });
});

describe("runSeed: fails closed when the count can't be trusted", () => {
  it("4. the count throws → refuses, nothing is written", async () => {
    const { deps } = makeDeps(async () => {
      throw new Error("connection reset");
    });
    const r = await runSeed(deps, SEED_PROGRAMS, SEED_REPORTS);
    expect(r).toMatchObject({ seeded: false, programCount: null });
    if (r.seeded) throw new Error("expected a refusal");
    expect(r.message).toContain("couldn't check");
    expect(deps.insertPrograms).not.toHaveBeenCalled();
    expect(deps.insertReports).not.toHaveBeenCalled();
  });

  it.each([-1, Number.NaN, 0.5, Number.POSITIVE_INFINITY])("5. a count of %s → refuses, nothing is written", async (bad) => {
    const { deps } = makeDeps(bad);
    const r = await runSeed(deps, SEED_PROGRAMS, SEED_REPORTS);
    expect(r).toMatchObject({ seeded: false, programCount: null });
    expect(deps.insertPrograms).not.toHaveBeenCalled();
    expect(deps.insertReports).not.toHaveBeenCalled();
  });
});

describe("runSeed: seeds an empty database", () => {
  it("6. 0 programs → counts first, then inserts programs, then reports", async () => {
    const { deps, calls } = makeDeps(0);
    const r = await runSeed(deps, SEED_PROGRAMS, SEED_REPORTS);
    expect(r).toEqual({ seeded: true, programs: SEED_PROGRAMS.length, reports: SEED_REPORTS.length });
    expect(calls).toEqual(["count", "programs", "reports"]);
    expect(deps.insertPrograms).toHaveBeenCalledWith(SEED_PROGRAMS);
    expect(deps.insertReports).toHaveBeenCalledWith(SEED_REPORTS);
  });

  it("7. if inserting programs fails, reports are never inserted (the error reaches the caller)", async () => {
    const { deps } = makeDeps(0);
    deps.insertPrograms.mockRejectedValueOnce(new Error("insert failed"));
    await expect(runSeed(deps, SEED_PROGRAMS, SEED_REPORTS)).rejects.toThrow("insert failed");
    expect(deps.insertReports).not.toHaveBeenCalled();
  });
});

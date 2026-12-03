import { describe, expect, it } from "vitest";
import { SEED_PROGRAMS, SEED_REPORTS, type SeedProgram, type SeedReport } from "@/data/seedData";
import { comparePrograms } from "@/lib/comparePrograms";
import { toProgramCard } from "@/lib/toProgramCard";
import { toProgramDetail } from "@/lib/toProgramDetail";
import {
  SAMPLE_LABEL,
  compareProgramsResult,
  getProgramResult,
  listProgramsResult,
  type ProgramWithReports,
} from "../tools";

const NOW = new Date("2026-11-24T00:00:00Z");

function withReports(p: SeedProgram, reports: SeedReport[] = SEED_REPORTS): ProgramWithReports {
  return { ...p, reports: reports.filter((r) => r.programId === p.id) };
}

const ROWS = SEED_PROGRAMS.map((p) => withReports(p));
const byId = (id: string) => ROWS.find((p) => p.id === id)!;

// A retired copy of a real program, so "hidden because retired" is the only difference.
const RETIRED: ProgramWithReports = { ...byId("prog-gold-coast-solar"), id: "prog-retired", name: "Retired Program", status: "retired" };

describe("list_programs", () => {
  it("matches the site's card data for every active program", () => {
    const result = listProgramsResult(ROWS, NOW);
    expect(result.programs).toEqual(ROWS.map((p) => toProgramCard(p, p.reports, NOW)));
    expect(result.label).toBe(SAMPLE_LABEL);
  });

  it("keeps the database's order (ORDER BY name), never re-sorting", () => {
    // Byte order puts "Zeta" before "alpha"; JS localeCompare would flip them.
    const zeta = { ...byId("prog-cashout-crew"), id: "z", name: "Zeta" };
    const alpha = { ...byId("prog-gold-coast-solar"), id: "a", name: "alpha" };
    expect(listProgramsResult([zeta, alpha], NOW).programs.map((p) => p.id)).toEqual(["z", "a"]);
  });

  it("excludes retired programs", () => {
    const ids = listProgramsResult([...ROWS, RETIRED], NOW).programs.map((p) => p.id);
    expect(ids).not.toContain("prog-retired");
    expect(ids).toHaveLength(ROWS.length);
  });

  it("shows the seeded X of Y and hides evidence below 3", () => {
    const cards = listProgramsResult(ROWS, NOW).programs;
    expect(cards.find((c) => c.id === "prog-gold-coast-solar")!.outcome).toEqual({ kind: "shown", jobCount: 8, knownCount: 10 });
    expect(cards.find((c) => c.id === "prog-next-level-tech")!.outcome).toEqual({ kind: "hidden" });
  });

  it("ignores pending and rejected reports", () => {
    const base = byId("prog-big-rig-academy");
    const extra: SeedReport[] = (["pending", "rejected"] as const).map((status, i) => ({
      ...base.reports[0],
      id: `extra-${i}`,
      status,
      jobWithin90Days: "no",
    }));
    const noisy = { ...base, reports: [...base.reports, ...extra] };
    const card = listProgramsResult([noisy], NOW).programs[0];
    expect(card.outcome).toEqual(listProgramsResult([base], NOW).programs[0].outcome);
  });
});

describe("get_program", () => {
  it("matches the site's detail data", () => {
    const p = byId("prog-cashout-crew");
    const result = getProgramResult(p, NOW);
    expect(result).toEqual({ label: SAMPLE_LABEL, found: true, program: toProgramDetail(p, p.reports, NOW) });
  });

  it("returns not found for an unknown or retired id", () => {
    expect(getProgramResult(null, NOW)).toMatchObject({ found: false, label: SAMPLE_LABEL });
    expect(getProgramResult(RETIRED, NOW)).toMatchObject({ found: false, label: SAMPLE_LABEL });
  });
});

describe("compare_programs", () => {
  const TRIO = ["prog-cashout-crew", "prog-gold-coast-solar", "prog-big-rig-academy"];

  it("matches comparePrograms in the picked order, with pay as the first row", () => {
    const result = compareProgramsResult(TRIO, ROWS, NOW);
    expect(result.kind).toBe("ok");
    if (result.kind !== "ok") return;
    expect(result.comparison).toEqual(comparePrograms(TRIO.map(byId), NOW));
    expect(result.comparison.programs.map((p) => p.id)).toEqual(TRIO);
    expect(result.comparison.rows[0].key).toBe("pay");
    expect(result.label).toBe(SAMPLE_LABEL);
  });

  it("has no score or ranking fields", () => {
    const result = compareProgramsResult(TRIO, ROWS, NOW);
    expect(JSON.stringify(result)).not.toMatch(/score|rank|best|percent/i);
  });

  it("counts retired and unknown ids as missing", () => {
    const result = compareProgramsResult(["prog-cashout-crew", "prog-retired", "nope"], [...ROWS, RETIRED], NOW);
    expect(result).toMatchObject({ kind: "empty", missingCount: 2, extraCount: 0 });
  });

  it("caps at 3 ids and reports the extras, like the site", () => {
    const result = compareProgramsResult([...TRIO, "prog-studio-crew"], ROWS, NOW);
    expect(result).toMatchObject({ kind: "ok", extraCount: 1 });
  });

  it("needs at least 2 programs", () => {
    expect(compareProgramsResult(["prog-cashout-crew"], ROWS, NOW)).toMatchObject({ kind: "empty" });
    expect(compareProgramsResult([], ROWS, NOW)).toMatchObject({ kind: "empty" });
  });

  it("returns unavailable, not a partial table, when a report row is bad", () => {
    const bad = { ...byId("prog-cashout-crew") };
    bad.reports = [{ ...bad.reports[0], status: "bogus" as SeedReport["status"] }];
    expect(compareProgramsResult(["prog-cashout-crew", "prog-gold-coast-solar"], [bad, byId("prog-gold-coast-solar")], NOW)).toMatchObject({
      kind: "unavailable",
    });
  });
});

import { describe, it, expect } from "vitest";
import { SEED_PROGRAMS } from "@/data/seedData";
import { toProgramCard, type ProgramCardInput, type ProgramCardReport } from "@/lib/toProgramCard";
import { toProgramDetail } from "@/lib/toProgramDetail";
import { comparePrograms, type CompareInput } from "@/lib/comparePrograms";

// Regression guard for N4/N5: pending and rejected reports must never change any public number.
const NOW = new Date("2026-12-02T19:00:00Z");
const OLD_EXIT = new Date("2026-06-30T12:00:00Z"); // well past 90 days

type Status = ProgramCardReport["status"];
type Job = ProgramCardReport["jobWithin90Days"];

let n = 0;
function row(status: Status, job: Job): ProgramCardReport {
  n++;
  return {
    id: `rep_${n}`,
    programId: "prog_a",
    exitDate: OLD_EXIT,
    jobWithin90Days: job,
    status,
    verification: "self_reported",
    reporterId: null,
    submitterHash: status === "approved" ? null : "c".repeat(64),
    reviewedAt: null,
    reviewedBy: null,
    rejectionReason: null,
    leftEarlyMonth: null,
    jobEndedMonth: null,
    isSample: false,
  };
}

const program: ProgramCardInput = { ...SEED_PROGRAMS[0], id: "prog_a" } as ProgramCardInput;
const other: ProgramCardInput = { ...SEED_PROGRAMS[1], id: "prog_b" } as ProgramCardInput;

// 3 approved (2 yes, 1 no) is the baseline that shows "2 of 3".
const approved = [row("approved", "yes"), row("approved", "yes"), row("approved", "no")];
// Noise that must be ignored: pending and rejected answers of every kind.
const noise = [
  row("pending", "yes"),
  row("pending", "yes"),
  row("pending", "no"),
  row("pending", "unknown"),
  row("rejected", "yes"),
  row("rejected", "no"),
  row("rejected", "unknown"),
];
const mixed = [...noise.slice(0, 3), ...approved, ...noise.slice(3)];

function compareInput(p: ProgramCardInput, reports: ProgramCardReport[]): CompareInput {
  return { ...p, reports };
}

describe("only approved reports count", () => {
  it("1. card: mixed pending/rejected gives the same numbers as approved-only (2 of 3)", () => {
    const base = toProgramCard(program, approved, NOW);
    expect(base.outcome).toEqual({ kind: "shown", jobCount: 2, knownCount: 3 });
    expect(toProgramCard(program, mixed, NOW)).toEqual(base);
  });

  it("2. card: pending + rejected alone never reveal numbers (stays hidden)", () => {
    expect(toProgramCard(program, noise, NOW).outcome).toEqual({ kind: "hidden" });
  });

  it("3. card: 2 approved + many pending yes still hidden (pending can't push past 3)", () => {
    const reports = [row("approved", "yes"), row("approved", "yes"), ...Array.from({ length: 10 }, () => row("pending", "yes"))];
    expect(toProgramCard(program, reports, NOW).outcome).toEqual({ kind: "hidden" });
  });

  it("4. detail: mixed gives the same outcome as approved-only, including unknown/too-early counts", () => {
    const base = toProgramDetail(program, approved, NOW);
    expect(base.outcome).toMatchObject({ kind: "shown", jobCount: 2, knownCount: 3, unknownCount: 0, tooEarlyCount: 0 });
    expect(toProgramDetail(program, mixed, NOW)).toEqual(base);
  });

  it("5. compare: mixed gives the same comparison as approved-only", () => {
    const base = comparePrograms([compareInput(program, approved), compareInput(other, approved)], NOW);
    const withNoise = comparePrograms([compareInput(program, mixed), compareInput(other, noise)], NOW);
    expect(withNoise.rows.find((r) => r.key === "outcome")!.cells[0]).toEqual(
      base.rows.find((r) => r.key === "outcome")!.cells[0],
    );
    // A program with only pending/rejected reports is hidden in the comparison.
    expect(withNoise.rows.find((r) => r.key === "outcome")!.cells[1]).toMatchObject({ hidden: true, jobCount: null });
    expect(withNoise.anyHidden).toBe(true);
  });

  it("6. approving changes the number: flipping one pending yes to approved gives 3 of 4", () => {
    const flipped = [...approved, row("approved", "yes"), ...noise];
    expect(toProgramCard(program, flipped, NOW).outcome).toEqual({ kind: "shown", jobCount: 3, knownCount: 4 });
  });
});

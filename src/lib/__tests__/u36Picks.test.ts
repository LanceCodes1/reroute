import { describe, expect, it } from "vitest";
import { parsePicks, serializePicks } from "@/lib/comparePick";
import { STACK_EXAMPLE, stackExample } from "@/lib/stack/stackExample";
import { SEED_PROGRAMS } from "@/data/seedData";

// U36: compare picks shared between the Programs page and a program page (this tab only), and Build my stack's example.
describe("parsePicks (shared compare picks, read back from this tab's storage)", () => {
  it("reads a saved list in pick order", () => {
    expect(parsePicks(serializePicks(["a", "b"]))).toEqual(["a", "b"]);
  });
  it("treats nothing, bad JSON, or a non-list as no picks", () => {
    for (const raw of [null, "", "{", "{}", '"a"', "42", "null"]) expect(parsePicks(raw)).toEqual([]);
  });
  it("keeps only non-empty strings, drops repeats, and keeps at most 3", () => {
    expect(parsePicks(JSON.stringify(["a", 1, "", "a", null, "b", "c", "d"]))).toEqual(["a", "b", "c"]);
  });
});

describe("Build my stack example", () => {
  const active = SEED_PROGRAMS.filter((p) => p.status !== "retired");
  const DEMO_TRIO = ["prog-cashout-crew", "prog-night-aide", "prog-peer-support"];

  // Changed Dec 8, 2026 (U46, Lance approved: tests naming the old example pair): Lance chose a new example pair,
  // CashOut Crew then Peer Support Specialist Scholarship, which are both in the demo trio. Still two different real,
  // active sample programs; "not the demo trio" is replaced by exactly the pair he named.
  it("is two different real, active sample programs: CashOut Crew, then Peer Support Specialist Scholarship", () => {
    const ids = [STACK_EXAMPLE.a.programId, STACK_EXAMPLE.b.programId];
    expect(new Set(ids).size).toBe(2);
    for (const id of ids) expect(active.map((p) => p.id)).toContain(id);
    expect(ids).toEqual(["prog-cashout-crew", "prog-peer-support"]);
    expect(ids.every((id) => DEMO_TRIO.includes(id))).toBe(true);
  });
  it("starts the second program after the first, within months 1 to 12", () => {
    expect(STACK_EXAMPLE.a.startMonth).toBeGreaterThanOrEqual(1);
    expect(STACK_EXAMPLE.b.startMonth).toBeGreaterThan(STACK_EXAMPLE.a.startMonth);
    expect(STACK_EXAMPLE.b.startMonth).toBeLessThanOrEqual(12);
  });
  it("is offered only when both programs are available", () => {
    const both = [STACK_EXAMPLE.a.programId, STACK_EXAMPLE.b.programId, "x"];
    expect(stackExample(both)).toEqual(STACK_EXAMPLE);
    expect(stackExample([STACK_EXAMPLE.a.programId])).toBeNull();
    expect(stackExample([])).toBeNull();
  });
});

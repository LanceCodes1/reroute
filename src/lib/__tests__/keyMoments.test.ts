import { describe, expect, it } from "vitest";
import { SAMPLE_ROUTES } from "@/lib/routes/sampleRoutes";
import { keyMoments } from "@/lib/routes/keyMoments";
import type { Route, RouteMonth, RouteMonthKind } from "@/lib/routes/types";

const byId = (id: string) => SAMPLE_ROUTES.find((r) => r.id === id)!;
const m = (month: number, kind: RouteMonthKind, incomeCents: number, note = `Month ${month}.`): RouteMonth => ({
  month,
  kind,
  programIds: kind === "program" ? ["prog-x"] : [],
  incomeCents,
  note,
});
const route = (months: RouteMonth[]): Route => ({ id: "t", name: "Test", personName: "Test Person", tagline: "", months });

describe("keyMoments (U21): 3 turning points picked by rules from the route's own months", () => {
  it("1. each sample route gets exactly 3 moments, in distinct months, sorted by month", () => {
    for (const r of SAMPLE_ROUTES) {
      const months = keyMoments(r).map((k) => k.month);
      expect(months, r.id).toHaveLength(3);
      expect(new Set(months).size, r.id).toBe(3);
      expect([...months].sort((a, b) => a - b), r.id).toEqual(months);
    }
  });

  it("2. every moment's income and note are copied from that month of the route (no invented numbers)", () => {
    for (const r of SAMPLE_ROUTES) {
      for (const k of keyMoments(r)) {
        const src = r.months.find((x) => x.month === k.month)!;
        expect(k.incomeCents, `${r.id} month ${k.month}`).toBe(src.incomeCents);
        expect(k.note).toBe(src.note);
      }
    }
  });

  it("3. how it ended is always the last month, worded from the ending", () => {
    expect(keyMoments(byId("stipend-chaser")).at(-1)).toMatchObject({ month: 12, type: "ending", label: "Ends the year with no job" });
    expect(keyMoments(byId("slow-and-steady")).at(-1)).toMatchObject({ month: 12, type: "ending", label: "Ends the year in a steady job" });
    const training = route([m(1, "program", 100000), m(2, "none", 0), m(3, "program", 100000)]);
    expect(keyMoments(training).at(-1)).toMatchObject({ month: 3, type: "ending", label: "Ends the year still in training" });
  });

  it("4. the first month in a job is a moment ('Starts a job')", () => {
    expect(keyMoments(byId("slow-and-steady"))).toContainEqual(expect.objectContaining({ month: 7, type: "first_job", label: "Starts a job" }));
    expect(keyMoments(byId("smart-stacker"))).toContainEqual(expect.objectContaining({ month: 8, type: "first_job" }));
  });

  it("5. the first month with no income is a moment", () => {
    expect(keyMoments(byId("stipend-chaser"))).toContainEqual(
      expect.objectContaining({ month: 3, type: "first_gap", label: "First month with no income", incomeCents: 0 }),
    );
  });

  it("6. biggest change: the largest month-to-month change, earliest on a tie, worded as a jump or a drop", () => {
    const rise = route([m(1, "program", 100000), m(2, "program", 150000), m(3, "program", 400000), m(4, "program", 400000), m(5, "program", 400000)]);
    expect(keyMoments(rise)).toContainEqual(expect.objectContaining({ month: 3, type: "biggest_change", label: "Biggest jump in income" }));
    const drop = route([m(1, "program", 400000), m(2, "program", 400000), m(3, "program", 100000), m(4, "program", 100000), m(5, "program", 100000)]);
    expect(keyMoments(drop)).toContainEqual(expect.objectContaining({ month: 3, type: "biggest_change", label: "Biggest drop in income" }));
    // Tie (+300000 at month 2, −300000 at month 3): the earlier month wins.
    const tie = route([m(1, "program", 100000), m(2, "program", 400000), m(3, "program", 100000), m(4, "program", 100000)]);
    expect(keyMoments(tie)).toContainEqual(expect.objectContaining({ month: 2, type: "biggest_change" }));
  });

  it("7. the first month home only fills in when fewer than 3 other moments exist", () => {
    expect(keyMoments(byId("slow-and-steady"))[0]).toMatchObject({ month: 1, type: "start", label: "First month home: starts a program" });
    expect(keyMoments(byId("stipend-chaser")).some((k) => k.type === "start")).toBe(false);
  });

  it("8. never invents a moment: a flat job all year gives only what the data shows (2 moments)", () => {
    const flat = route([1, 2, 3, 4, 5, 6].map((n) => m(n, "job", 300000)));
    expect(keyMoments(flat).map((k) => [k.month, k.type])).toEqual([
      [1, "first_job"],
      [6, "ending"],
    ]);
    expect(keyMoments(route([]))).toEqual([]);
  });

  it("9. months out of order are read in month order; one month is one moment (the ending wins over first job)", () => {
    const shuffled = route([m(3, "job", 300000), m(1, "program", 100000), m(2, "none", 0)]);
    expect(keyMoments(shuffled).map((k) => [k.month, k.type])).toEqual([
      [1, "start"],
      [2, "first_gap"],
      [3, "ending"],
    ]);
  });

  it("10. the exact picks for the three sample routes (for Lance to check the story)", () => {
    const picks = (id: string) => keyMoments(byId(id)).map((k) => [k.month, k.type]);
    expect(picks("stipend-chaser")).toEqual([
      [3, "first_gap"],
      [4, "biggest_change"],
      [12, "ending"],
    ]);
    expect(picks("slow-and-steady")).toEqual([
      [1, "start"],
      [7, "first_job"],
      [12, "ending"],
    ]);
    expect(picks("smart-stacker")).toEqual([
      [2, "biggest_change"],
      [8, "first_job"],
      [12, "ending"],
    ]);
  });
});

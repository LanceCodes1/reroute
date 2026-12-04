import { describe, it, expect } from "vitest";
import { summarizePaths } from "@/lib/projection/summarizePaths";
import { PROJECTION_LABEL, PROJECTION_MONTHS, type PathProjection } from "@/lib/projection/types";

// Rules: mostToday = highest month-1 mid; mostAtYear1 = highest total mid over months 1–12 (a path with any
// unknown month in 1–12 has no Year 1 total); mostAtYear5 = highest month-60 mid. Unknown values never win.
// Ties return every tied id, in input order. Retired paths never win. No path → empty list.

// A path whose month-m mid is midFor(m); low/high mirror mid. null → that month is unknown.
function path(id: string, midFor: (m: number) => number | null, extra: Partial<PathProjection> = {}): PathProjection {
  return {
    programId: id,
    name: `Path ${id}`,
    months: PROJECTION_MONTHS.map((m) => {
      const v = midFor(m);
      return { month: m, low: v, mid: v, high: v };
    }),
    stops: [],
    effort: { level: "Medium", hoursPerWeek: 30, weeks: 12 },
    verification: "UNVERIFIED",
    hidden: false,
    label: PROJECTION_LABEL,
    ...extra,
  };
}

// Quick cash: high now, flat and low later.
const quick = path("quick", (m) => (m === 1 ? 300000 : 100000));
// Slow start: $0 for 3 months, then more; grows.
const slow = path("slow", (m) => (m <= 3 ? 0 : m <= 12 ? 250000 : m === 60 ? 320000 : 280000));
// Steady: same every month.
const steady = path("steady", () => 150000);

describe("summarizePaths", () => {
  it("1. picks the most today, over Year 1, and at Year 5", () => {
    expect(summarizePaths([quick, slow, steady])).toEqual({
      mostToday: ["quick"], // 300,000 in month 1
      mostAtYear1: ["slow"], // 9 × 250,000 = 2,250,000 vs quick 1,400,000 and steady 1,800,000
      mostAtYear5: ["slow"], // 320,000
    });
  });

  it("2. ties return every tied id, in input order", () => {
    const a = path("a", () => 200000);
    const b = path("b", () => 200000);
    const c = path("c", () => 100000);
    expect(summarizePaths([a, c, b])).toEqual({ mostToday: ["a", "b"], mostAtYear1: ["a", "b"], mostAtYear5: ["a", "b"] });
  });

  it("3. unknown values never win: null month 1, any null in months 1–12, null month 60", () => {
    const unknownToday = path("unknown-today", (m) => (m === 1 ? null : 900000));
    const gapInYear1 = path("gap", (m) => (m === 7 ? null : 500000));
    const unknownYear5 = path("unknown-y5", (m) => (m === 60 ? null : 10));
    const small = path("small", () => 1000);
    const s = summarizePaths([unknownToday, gapInYear1, unknownYear5, small]);
    expect(s.mostToday).toEqual(["gap"]); // 500,000; unknown-today is skipped
    expect(s.mostAtYear1).toEqual(["small"]); // 12,000; unknown-y5 totals 120; the other two have a gap
    expect(s.mostAtYear5).toEqual(["unknown-today"]); // 900,000 at month 60
  });

  it("4. a hidden path still competes on the numbers it shows (program pay is not outcome-based)", () => {
    const hiddenRich = path("hidden", (m) => (m === 1 ? 999999 : null), { hidden: true, hiddenReason: "Fewer than 3 known outcomes" });
    const s = summarizePaths([hiddenRich, steady]);
    expect(s.mostToday).toEqual(["hidden"]);
    expect(s.mostAtYear1).toEqual(["steady"]);
    expect(s.mostAtYear5).toEqual(["steady"]);
  });

  it("5. a retired path never wins, even with numbers", () => {
    const retired = path("retired", () => 999999, { hidden: true, hiddenReason: "Program is retired" });
    expect(summarizePaths([retired, steady])).toEqual({ mostToday: ["steady"], mostAtYear1: ["steady"], mostAtYear5: ["steady"] });
  });

  it("6. zero is a real number and can win (all paths pay $0 today → all tie)", () => {
    const t1 = path("t1", (m) => (m <= 3 ? 0 : 100));
    const t2 = path("t2", (m) => (m <= 3 ? 0 : 200));
    expect(summarizePaths([t1, t2]).mostToday).toEqual(["t1", "t2"]);
  });

  it("7. no paths, or no known numbers → empty lists", () => {
    expect(summarizePaths([])).toEqual({ mostToday: [], mostAtYear1: [], mostAtYear5: [] });
    const blank = path("blank", () => null);
    expect(summarizePaths([blank])).toEqual({ mostToday: [], mostAtYear1: [], mostAtYear5: [] });
  });

  it("8. doesn't change its input", () => {
    const input = [quick, slow, steady];
    const before = JSON.stringify(input);
    summarizePaths(input);
    expect(JSON.stringify(input)).toBe(before);
  });
});

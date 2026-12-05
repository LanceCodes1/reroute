import { describe, it, expect } from "vitest";
import { toLongView } from "@/lib/ari/longViewInput";
import { summarizePaths } from "@/lib/projection/summarizePaths";
import { PROJECTION_LABEL, PROJECTION_MONTHS, type PathProjection } from "@/lib/projection/types";

// A path whose month-m mid is f(m) (cents); low/high mirror mid. null → unknown.
function mk(id: string, f: (m: number) => number | null, extra: Partial<PathProjection> = {}): PathProjection {
  return {
    programId: id,
    name: `Path ${id.toUpperCase()}`,
    months: PROJECTION_MONTHS.map((m) => ({ month: m, low: f(m), mid: f(m), high: f(m) })),
    stops: [],
    effort: { level: "Heavy", hoursPerWeek: 35, weeks: 8 },
    verification: "VERIFIED",
    hidden: false,
    label: PROJECTION_LABEL,
    ...extra,
  };
}

// A: training then $4,000/month, $4,500 at Year 5. B: a JOB at $3,800/month from month 1.
const A = mk("a", (m) => (m <= 2 ? 0 : m === 60 ? 450000 : 400000), {
  stops: [{ type: "LEFT_EARLY", month: 1, count: 3, outOf: 11, share: 3 / 11 }],
});
const B = mk("b", () => 380000, { effort: { level: "Heavy", hoursPerWeek: 40, weeks: null } });
const data = (paths: PathProjection[], pathTypes: Record<string, string | null>) => ({
  paths,
  summary: summarizePaths(paths),
  pathTypes,
});

describe("toLongView: per path", () => {
  const lv = toLongView(data([A, B], { a: "TRAINING", b: "JOB" }));

  it("1. today, over Year 1 and Year 5 come straight from the projection (whole dollars)", () => {
    expect(lv.paths[0]).toMatchObject({ today: "$0/month", year1Total: "$40,000", year5: "$4,500/month" });
    expect(lv.paths[1]).toMatchObject({ today: "$3,800/month", year1Total: "$45,600", year5: "$3,800/month" });
  });
  it("2. months at $0 in Year 1 and the first paid month", () => {
    expect(lv.paths[0]).toMatchObject({ zeroPayMonths: 2, firstPaidMonth: "Month 3" });
    expect(lv.paths[1]).toMatchObject({ zeroPayMonths: 0, firstPaidMonth: "Month 1" });
  });
  it("3. stops as X of Y with the month; counts kept for the number guard", () => {
    expect(lv.paths[0].stops).toEqual([{ text: "3 of 11 left early, Month 1", count: 3, outOf: 11, month: 1 }]);
  });
  it("4. effort in plain words; a JOB is 'Ongoing' and flagged 'if hired'", () => {
    expect(lv.paths[0]).toMatchObject({ effort: "35 hrs/week · 8 weeks · Heavy", ifHired: false });
    expect(lv.paths[1]).toMatchObject({ effort: "40 hrs/week · Ongoing · Heavy", ifHired: true });
  });
});

describe("toLongView: unknowns are null, never guessed", () => {
  it("5. one unknown Year 1 month means no Year 1 total (same rule as summarizePaths)", () => {
    const p = mk("c", (m) => (m === 7 ? null : 100000));
    expect(toLongView(data([p, A], {})).paths[0]).toMatchObject({ today: "$1,000/month", year1Total: null });
  });
  it("6. unknown month 1 and Year 5 are null", () => {
    const p = mk("c", (m) => (m === 1 || m === 60 ? null : 100000));
    expect(toLongView(data([p, A], {})).paths[0]).toMatchObject({ today: null, year5: null });
  });
  it("7. all of Year 1 unknown: no $0 count and no first paid month", () => {
    const p = mk("c", (m) => (m <= 12 ? null : 100000));
    expect(toLongView(data([p, A], {})).paths[0]).toMatchObject({ zeroPayMonths: null, firstPaidMonth: null });
  });
  // M3 (Lance OK, Dec 5, 2026): any unknown Year 1 month means neither is known; Ari is told "not enough info".
  it("7a. some Year 1 months unknown (7–12): no $0 count and no first paid month", () => {
    const p = mk("c", (m) => (m >= 7 && m <= 12 ? null : 100000));
    expect(toLongView(data([p, A], {})).paths[0]).toMatchObject({ zeroPayMonths: null, firstPaidMonth: null });
  });
  it("7b. Month 1 unknown, every other month paid: no $0 count and no first paid month", () => {
    const p = mk("c", (m) => (m === 1 ? null : 100000));
    expect(toLongView(data([p, A], {})).paths[0]).toMatchObject({ zeroPayMonths: null, firstPaidMonth: null });
  });
  it("8. a hidden path keeps its pay but no stops, with the reason", () => {
    const p = mk("c", () => 100000, { hidden: true, hiddenReason: "Fewer than 3 known outcomes", stops: [] });
    expect(toLongView(data([p, A], {})).paths[0]).toMatchObject({
      hidden: true,
      hiddenReason: "Fewer than 3 known outcomes",
      stops: [],
      today: "$1,000/month",
    });
  });
});

describe("toLongView: summary row wording", () => {
  it("9. 'Most today: NAME, $X/month', with (if hired) on JOB names", () => {
    expect(toLongView(data([A, B], { a: "TRAINING", b: "JOB" })).summary).toEqual([
      "Most today: Path B (if hired), $3,800/month",
      "Most over Year 1: Path B (if hired), $45,600",
      "Most at Year 5: Path A, $4,500/month",
    ]);
  });
  it("10. ties list every name; nothing known says Not enough info", () => {
    const same = mk("c", () => 380000);
    const none = mk("d", () => null);
    expect(toLongView(data([B, same], {})).summary[0]).toBe("Most today: Path B and Path C, $3,800/month");
    expect(toLongView(data([none, mk("e", () => null)], {})).summary).toEqual([
      "Most today: Not enough info",
      "Most over Year 1: Not enough info",
      "Most at Year 5: Not enough info",
    ]);
  });
  it("11. no 'best', 'pays most' or percent anywhere", () => {
    const text = JSON.stringify(toLongView(data([A, B], { b: "JOB" })));
    expect(text).not.toMatch(/best|pays most|%|percent/i);
  });
});

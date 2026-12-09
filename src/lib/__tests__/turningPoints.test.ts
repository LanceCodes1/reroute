import { describe, expect, it } from "vitest";
import { SAMPLE_ROUTES } from "@/lib/routes/sampleRoutes";
import { TURNING_POINTS, turningPoints, yearEndLine } from "@/lib/routes/turningPoints";

// U47 turning points (Lance, Dec 8): three per road, by label and month. Amounts and notes are read from the route data
// word for word; nothing is typed in or invented.
const route = (id: string) => SAMPLE_ROUTES.find((r) => r.id === id)!;

describe("the three turning points on each road", () => {
  it("Tomas: Got stuck (Month 3), Pivoted (Month 4), What came next (Month 7)", () => {
    expect(turningPoints(route("stipend-chaser")).map((t) => [t.label, t.month])).toEqual([
      ["Got stuck", 3],
      ["Pivoted", 4],
      ["What came next", 7],
    ]);
  });

  it("Denise: Money was tight (the month whose note says so), Kept going (Month 5), What came next (Month 7)", () => {
    const points = turningPoints(route("slow-and-steady"));
    expect(points.map((t) => [t.label, t.month])).toEqual([
      ["Money was tight", 1],
      ["Kept going", 5],
      ["What came next", 7],
    ]);
    // The only Denise month whose note says money was tight.
    const tight = route("slow-and-steady").months.filter((m) => /tight/i.test(m.note)).map((m) => m.month);
    expect(tight).toEqual([points[0].month]);
  });

  it("Andre: Needed cash now (Month 1), Pivoted (Month 2), What came next (Month 8)", () => {
    expect(turningPoints(route("smart-stacker")).map((t) => [t.label, t.month])).toEqual([
      ["Needed cash now", 1],
      ["Pivoted", 2],
      ["What came next", 8],
    ]);
  });

  it("every amount and note is that month's, word for word from the route data", () => {
    for (const r of SAMPLE_ROUTES) {
      for (const t of turningPoints(r)) {
        const m = r.months.find((x) => x.month === t.month)!;
        expect(t.incomeCents, `${r.id} ${t.month}`).toBe(m.incomeCents);
        expect(t.note, `${r.id} ${t.month}`).toBe(m.note);
        expect(t.programIds).toEqual(m.programIds);
      }
    }
  });

  it("the months are in order and the labels are three per road", () => {
    for (const r of SAMPLE_ROUTES) {
      const months = turningPoints(r).map((t) => t.month);
      expect(months).toHaveLength(3);
      expect([...months].sort((a, b) => a - b)).toEqual(months);
    }
    expect(Object.keys(TURNING_POINTS).sort()).toEqual(SAMPLE_ROUTES.map((r) => r.id).sort());
  });

  it("each has a short line for the closed card: plain, never a ranking, a judgment or a promise", () => {
    for (const r of SAMPLE_ROUTES) {
      for (const t of turningPoints(r)) {
        expect(t.short.length, t.short).toBeGreaterThan(5);
        expect(t.short.length, t.short).toBeLessThanOrEqual(60);
        expect(`${t.label} ${t.short}`).not.toMatch(/\b(best|worst|smart|dumb|mistake|wrong|bad|good|right|rank|winner|guarantee|promise|should)\b/i);
      }
    }
  });

  it("a road with no turning points listed gets none (nothing invented)", () => {
    expect(turningPoints({ ...route("stipend-chaser"), id: "not-a-road" })).toEqual([]);
  });
});

describe("Tomas's year-end line", () => {
  it("says plainly that he ends the year with no steady job yet, from his Month 12 note", () => {
    const r = route("stipend-chaser");
    expect(r.months.find((m) => m.month === 12)!.note).toBe("No steady job yet.");
    expect(yearEndLine(r)).toBe("He ends the year with no steady job yet.");
  });

  it("only Tomas's road has one", () => {
    expect(yearEndLine(route("slow-and-steady"))).toBeNull();
    expect(yearEndLine(route("smart-stacker"))).toBeNull();
  });
});

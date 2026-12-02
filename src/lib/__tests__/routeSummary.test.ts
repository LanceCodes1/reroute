import { describe, expect, it } from "vitest";
import { routeSummary } from "@/lib/routes/routeSummary";
import type { Route, RouteMonth, RouteMonthKind } from "@/lib/routes/types";

function m(month: number, incomeCents: number, kind: RouteMonthKind = "program"): RouteMonth {
  return { month, kind, programIds: [], incomeCents, note: "" };
}
function route(months: RouteMonth[]): Route {
  return { id: "r", name: "n", personName: "p", tagline: "t", months };
}

describe("routeSummary", () => {
  it("totals income and counts zero-income months over a full year", () => {
    const months = Array.from({ length: 12 }, (_, i) => m(i + 1, i < 3 ? 0 : 100_000, i < 3 ? "none" : "job"));
    expect(routeSummary(route(months))).toEqual({
      totalCents: 900_000,
      noIncomeMonths: 3,
      ending: "job",
      monthsCovered: 12,
      invalidMonths: [],
    });
  });

  it("counts gaps in the middle", () => {
    const s = routeSummary(route([m(1, 50_000), m(2, 0, "none"), m(3, 50_000), m(4, 0, "none")]));
    expect(s.noIncomeMonths).toBe(2);
    expect(s.totalCents).toBe(100_000);
    expect(s.ending).toBe("no_job");
  });

  it("ends in_training when the last month is a program", () => {
    expect(routeSummary(route([m(1, 0, "none"), m(2, 10_000, "program")])).ending).toBe("in_training");
  });

  it("ends job when the last month is a job", () => {
    expect(routeSummary(route([m(1, 10_000, "program"), m(2, 20_000, "job")])).ending).toBe("job");
  });

  it("handles an empty route", () => {
    expect(routeSummary(route([]))).toEqual({
      totalCents: 0,
      noIncomeMonths: 0,
      ending: "no_job",
      monthsCovered: 0,
      invalidMonths: [],
    });
  });

  it("covers only the months present on a route under 12 months", () => {
    const s = routeSummary(route([m(1, 10_000), m(2, 0, "none"), m(3, 10_000)]));
    expect(s.monthsCovered).toBe(3);
    expect(s.noIncomeMonths).toBe(1);
  });

  it("takes the ending from the highest month, not array order", () => {
    const s = routeSummary(route([m(3, 30_000, "job"), m(1, 0, "none"), m(2, 10_000, "program")]));
    expect(s.ending).toBe("job");
  });

  it.each([
    ["negative", -500],
    ["NaN", Number.NaN],
    ["Infinity", Number.POSITIVE_INFINITY],
    ["fractional", 12.5],
    ["a string", "900" as unknown as number],
    ["null", null as unknown as number],
  ])("treats %s income as $0, counts it as no income, and reports it", (_label, bad) => {
    const s = routeSummary(route([m(1, 10_000), m(2, bad)]));
    expect(s.totalCents).toBe(10_000);
    expect(s.noIncomeMonths).toBe(1);
    expect(s.invalidMonths).toEqual([2]);
  });
});

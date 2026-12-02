import { describe, expect, it } from "vitest";
import { SAMPLE_ROUTES } from "@/lib/routes/sampleRoutes";
import { routeSummary } from "@/lib/routes/routeSummary";
import { SEED_PROGRAMS } from "@/data/seedData";

const byId = (id: string) => SAMPLE_ROUTES.find((r) => r.id === id)!;

describe("SAMPLE_ROUTES", () => {
  it("has the three routes, each with months 1–12 in order", () => {
    expect(SAMPLE_ROUTES.map((r) => r.id)).toEqual(["stipend-chaser", "slow-and-steady", "smart-stacker"]);
    for (const r of SAMPLE_ROUTES) expect(r.months.map((m) => m.month)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
  });

  it("only references seeded program ids, and only on program months", () => {
    const ids = new Set(SEED_PROGRAMS.map((p) => p.id));
    for (const r of SAMPLE_ROUTES)
      for (const m of r.months) {
        for (const id of m.programIds) expect(ids.has(id)).toBe(true);
        expect(m.programIds.length > 0).toBe(m.kind === "program");
      }
  });

  it("has valid income on every month", () => {
    for (const r of SAMPLE_ROUTES) expect(routeSummary(r).invalidMonths).toEqual([]);
  });

  it("stipend chaser: income stops and starts, no job at month 12", () => {
    expect(routeSummary(byId("stipend-chaser"))).toMatchObject({ totalCents: 1_610_000, noIncomeMonths: 6, ending: "no_job" });
  });

  it("slow and steady: no gaps, ends in a job", () => {
    expect(routeSummary(byId("slow-and-steady"))).toMatchObject({ totalCents: 3_660_000, noIncomeMonths: 0, ending: "job" });
  });

  it("smart stacker: no gaps, ends in a job", () => {
    expect(routeSummary(byId("smart-stacker"))).toMatchObject({ totalCents: 3_780_000, noIncomeMonths: 0, ending: "job" });
  });
});

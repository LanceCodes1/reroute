import { describe, it, expect } from "vitest";
import {
  buildRuns,
  gapExtent,
  interpolateMid,
  monthToX,
  niceMax,
  valueToY,
} from "@/lib/pathChart/scale";
import { PROJECTION_MONTHS, type MonthProjection } from "@/lib/projection/types";

// Layout rules: Year 1 (months 1–12, evenly spaced) takes 60% of the width; Years 2, 3, 5 split the last 40% equally.
const W = 1000;

function months(midFor: (m: number) => number | null): MonthProjection[] {
  return PROJECTION_MONTHS.map((m) => {
    const v = midFor(m);
    return { month: m, low: v === null ? null : v - 10, mid: v, high: v === null ? null : v + 10 };
  });
}

describe("monthToX", () => {
  it("puts month 1 at the left edge and month 12 at 60% of the width", () => {
    expect(monthToX(1, W)).toBe(0);
    expect(monthToX(12, W)).toBeCloseTo(600);
  });
  it("spaces Year 1 months evenly", () => {
    const step = 600 / 11; // 11 steps between month 1 and month 12
    expect(monthToX(2, W)).toBeCloseTo(step);
    expect(monthToX(7, W)).toBeCloseTo(6 * step);
  });
  it("splits the last 40% into three equal slots for Years 2, 3, 5", () => {
    expect(monthToX(24, W)).toBeCloseTo(600 + 400 / 3);
    expect(monthToX(36, W)).toBeCloseTo(600 + 800 / 3);
    expect(monthToX(60, W)).toBeCloseTo(1000);
  });
  it("places months between checkpoints between their x positions", () => {
    expect(monthToX(18, W)).toBeCloseTo((monthToX(12, W) + monthToX(24, W)) / 2);
    expect(monthToX(48, W)).toBeCloseTo((monthToX(36, W) + monthToX(60, W)) / 2);
  });
  it("clamps months outside 1–60", () => {
    expect(monthToX(0, W)).toBe(0);
    expect(monthToX(-5, W)).toBe(0);
    expect(monthToX(99, W)).toBeCloseTo(1000);
  });
});

describe("niceMax", () => {
  // Steps changed by Lance (Dec 4 visual review): 1/2/5 left a ~$5k line under a $10k max, squashing the chart.
  it("rounds up to 1, 1.5, 2, 2.5, 3, 4, 5, 6, 7.5 or 10 times a power of ten (in cents)", () => {
    expect(niceMax(123456)).toBe(150000);
    expect(niceMax(450000)).toBe(500000);
    expect(niceMax(500000)).toBe(500000);
    expect(niceMax(500001)).toBe(600000);
    expect(niceMax(99999)).toBe(100000);
    expect(niceMax(210000)).toBe(250000);
    expect(niceMax(260000)).toBe(300000);
    expect(niceMax(310000)).toBe(400000);
    expect(niceMax(610000)).toBe(750000);
    expect(niceMax(760000)).toBe(1000000);
  });
  it("a ~$5k top line gets a max just above it, not $10k", () => {
    expect(niceMax(560000)).toBe(600000);
  });
  it("falls back to $1,000 when there is nothing to scale", () => {
    expect(niceMax(0)).toBe(100000);
    expect(niceMax(null)).toBe(100000);
    expect(niceMax(-50)).toBe(100000);
  });
});

describe("valueToY", () => {
  it("maps 0 to the bottom and max to the top (SVG y grows downward)", () => {
    expect(valueToY(0, 200000, 300)).toBe(300);
    expect(valueToY(200000, 200000, 300)).toBe(0);
    expect(valueToY(100000, 200000, 300)).toBe(150);
  });
  it("clamps values above max to the top", () => {
    expect(valueToY(999999, 200000, 300)).toBe(0);
  });
});

describe("buildRuns", () => {
  it("one run when every month is known, no gaps", () => {
    const { runs, gaps } = buildRuns(months(() => 1000));
    expect(runs).toHaveLength(1);
    expect(runs[0].points).toHaveLength(15);
    expect(gaps).toEqual([]);
  });
  it("breaks the line at unknown months; they become gaps, never zero", () => {
    const { runs, gaps } = buildRuns(months((m) => (m >= 4 && m <= 6 ? null : 1000)));
    expect(runs.map((r) => r.points.map((p) => p.month))).toEqual([[1, 2, 3], [7, 8, 9, 10, 11, 12, 24, 36, 60]]);
    expect(gaps).toEqual([{ startMonth: 4, endMonth: 6 }]);
    expect(runs.flatMap((r) => r.points).every((p) => p.mid !== 0)).toBe(true);
  });
  it("a real $0 month is known and stays on the line", () => {
    const { runs, gaps } = buildRuns(months((m) => (m <= 3 ? 0 : 500)));
    expect(runs).toHaveLength(1);
    expect(runs[0].points[0].mid).toBe(0);
    expect(gaps).toEqual([]);
  });
  it("all unknown: no runs, one gap over the whole timeline", () => {
    const { runs, gaps } = buildRuns(months(() => null));
    expect(runs).toEqual([]);
    expect(gaps).toEqual([{ startMonth: 1, endMonth: 60 }]);
  });
  it("a gap at the start or end is reported too", () => {
    const { gaps } = buildRuns(months((m) => (m === 1 || m >= 36 ? null : 1)));
    expect(gaps).toEqual([
      { startMonth: 1, endMonth: 1 },
      { startMonth: 36, endMonth: 60 },
    ]);
  });
  it("a single known month between gaps is a run of one point", () => {
    const { runs } = buildRuns(months((m) => (m === 5 ? 700 : null)));
    expect(runs).toHaveLength(1);
    expect(runs[0].points).toHaveLength(1);
  });
});

describe("gapExtent", () => {
  it("covers from halfway to the previous slot to halfway to the next slot", () => {
    const { x0, x1 } = gapExtent({ startMonth: 4, endMonth: 6 }, W);
    expect(x0).toBeCloseTo((monthToX(3, W) + monthToX(4, W)) / 2);
    expect(x1).toBeCloseTo((monthToX(6, W) + monthToX(7, W)) / 2);
  });
  it("starts at the left edge when the gap starts at month 1", () => {
    expect(gapExtent({ startMonth: 1, endMonth: 2 }, W).x0).toBe(0);
  });
  it("ends at the right edge when the gap runs through month 60", () => {
    expect(gapExtent({ startMonth: 36, endMonth: 60 }, W).x1).toBeCloseTo(1000);
  });
});

describe("interpolateMid", () => {
  const ms = months((m) => m * 100);
  it("returns the mid for a month on the timeline", () => {
    expect(interpolateMid(ms, 5)).toBe(500);
    expect(interpolateMid(ms, 24)).toBe(2400);
  });
  it("interpolates between two known neighboring checkpoints", () => {
    expect(interpolateMid(ms, 18)).toBe((1200 + 2400) / 2);
  });
  it("is unknown when a neighbor is unknown, never a guess", () => {
    expect(interpolateMid(months((m) => (m === 24 ? null : 1000)), 18)).toBeNull();
    expect(interpolateMid(months(() => null), 5)).toBeNull();
  });
  it("is unknown outside 1–60", () => {
    expect(interpolateMid(ms, 0)).toBeNull();
    expect(interpolateMid(ms, 61)).toBeNull();
  });
});

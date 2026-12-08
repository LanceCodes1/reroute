import { describe, expect, it } from "vitest";
import { REVEAL_BUDGET_S, revealEnd, revealTiming } from "@/lib/pathChart/revealTiming";

// U35 (DESIGN-SYSTEM 7, row 4): the Path Builder chart reveal takes 400 to 600 ms in all, every line included.
describe("revealTiming", () => {
  it("the whole reveal (lines, bands, labels, markers) ends within 600 ms for 1, 2 or 3 paths", () => {
    expect(REVEAL_BUDGET_S).toBe(0.6);
    for (const n of [1, 2, 3]) expect(revealEnd(n, true), `${n} paths`).toBeLessThanOrEqual(0.6);
  });

  it("is still a visible reveal: at least 400 ms with 3 paths", () => {
    expect(revealEnd(3, true)).toBeGreaterThanOrEqual(0.4);
  });

  it("every part of every path ends inside the budget", () => {
    const t = revealTiming(true);
    for (const i of [0, 1, 2]) {
      expect(t.lineDelay(i) + t.lineDuration).toBeLessThanOrEqual(0.6);
      expect(t.bandDelay(i) + t.bandDuration).toBeLessThanOrEqual(0.6);
      expect(t.labelDelay(i) + t.labelDuration).toBeLessThanOrEqual(0.6);
      expect(t.markerDelay(i) + t.markerDuration).toBeLessThanOrEqual(0.6);
    }
  });

  it("lines still draw left to right one after another (a small stagger)", () => {
    const t = revealTiming(true);
    expect(t.lineDelay(1)).toBeGreaterThan(t.lineDelay(0));
    expect(t.lineDelay(2)).toBeGreaterThan(t.lineDelay(1));
  });

  it("Reduce Motion (or before mount): everything is instant, all zero", () => {
    const t = revealTiming(false);
    for (const i of [0, 1, 2]) {
      expect([t.lineDelay(i), t.bandDelay(i), t.labelDelay(i), t.markerDelay(i)]).toEqual([0, 0, 0, 0]);
    }
    expect([t.lineDuration, t.bandDuration, t.labelDuration, t.markerDuration]).toEqual([0, 0, 0, 0]);
    expect(revealEnd(3, false)).toBe(0);
  });
});

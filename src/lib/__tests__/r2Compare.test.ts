import { describe, expect, it } from "vitest";
import { compareDash } from "@/lib/compareDash";
import { placeTooltip } from "@/lib/pathChart/tooltipPlacement";
import { DEMO_IDS, HIDDEN_PAIR_IDS, seedComparison, seedProjection } from "./ariFixtures";

// Round 2, part B (Lance, Dec 8): a row of people under each "X of Y" in the Where it led box. One person per counted
// answer, so the row always matches "X of Y": unknown answers aren't drawn (an empty person would read as "no").
const dashFor = (ids: string[]) => compareDash(seedComparison(ids), seedProjection(ids));

describe("Where it led: one person per report counted in X of Y", () => {
  const dash = dashFor(DEMO_IDS);
  const led = dash[1];

  it("1. filled = X (got a job within 90 days), total = Y, matching the figure", () => {
    expect(led.items.map((i) => i.value)).toEqual(["2 of 11", "6 of 7", "7 of 8"]);
    expect(led.items.map((i) => i.people)).toEqual([
      { filled: 2, total: 11 },
      { filled: 6, total: 7 },
      { filled: 7, total: 8 },
    ]);
  });

  it("2. unknown answers are never drawn as an empty person: 10 approved reports, 3 unknown → 7 people, 5 filled", () => {
    const chw = dashFor(["prog-chw-fellowship", "prog-cashout-crew"])[1].items[0];
    expect(chw.value).toBe("5 of 7");
    expect(chw.people).toEqual({ filled: 5, total: 7 });
  });

  it("3. too few reports: no people, the words 'Not enough reports yet.'", () => {
    const hidden = dashFor(HIDDEN_PAIR_IDS)[1].items[0];
    expect(hidden.value).toBe("Not enough reports yet.");
    expect(hidden.people).toBeNull();
  });

  // Lance, Dec 9: legend reworded (only reports with a known answer are drawn).
  it("4. one legend line in that box only; no other box draws people", () => {
    expect(led.legend).toBe("Each person is one report with a known answer.");
    for (const b of [dash[0], dash[2]]) {
      expect(b.legend).toBeNull();
      expect(b.items.every((i) => i.people === null)).toBe(true);
    }
  });
});

// Lance, Dec 9: more than 24 people would be too many to read (and would push the chart down): words only.
describe("Where it led: at most 24 people", () => {
  const withCounts = (jobCount: number, knownCount: number) => {
    const comparison = seedComparison(DEMO_IDS);
    const rows = comparison.rows.map((r) =>
      r.key === "outcome" ? { ...r, cells: r.cells.map((c, i) => (i === 0 ? { ...c, jobCount, knownCount } : c)) } : r,
    ) as typeof comparison.rows;
    return compareDash({ ...comparison, rows }, seedProjection(DEMO_IDS))[1].items[0];
  };

  it("8. 24 known answers: 24 people", () => {
    const item = withCounts(7, 24);
    expect(item.value).toBe("7 of 24");
    expect(item.people).toEqual({ filled: 7, total: 24 });
  });

  it("9. 25 known answers: words only, no people", () => {
    const item = withCounts(7, 25);
    expect(item.value).toBe("7 of 25");
    expect(item.people).toBeNull();
  });

  it("10. 31 known answers: '7 of 31', words only", () => {
    const item = withCounts(7, 31);
    expect(item.value).toBe("7 of 31");
    expect(item.detail).toBe("got a job within 90 days of leaving");
    expect(item.people).toBeNull();
  });

  it("11. when no program in the box shows people, the legend isn't shown either", () => {
    const comparison = seedComparison(DEMO_IDS);
    const rows = comparison.rows.map((r) =>
      r.key === "outcome" ? { ...r, cells: r.cells.map((c) => ({ ...c, jobCount: 7, knownCount: 31 })) } : r,
    ) as typeof comparison.rows;
    const box = compareDash({ ...comparison, rows }, seedProjection(DEMO_IDS))[1];
    expect(box.items.every((i) => i.people === null)).toBe(true);
    expect(box.legend).toBeNull();
  });
});

// The hover note stays left of the program labels: never past rightLimit (the plot's right edge, in box pixels).
describe("placeTooltip with a right limit", () => {
  const box = { width: 900, height: 340 };
  const tip = { width: 224, height: 90 };

  it("5. a marker near the labels: the note ends at the limit, not over the labels", () => {
    const p = placeTooltip({ x: 700, y: 200 }, box, tip, 12, 4, 680);
    expect(p.left + tip.width).toBeLessThanOrEqual(680 - 4);
    expect(p.side).toBe("above");
  });

  it("6. a marker far from the labels: unchanged (centered on it)", () => {
    expect(placeTooltip({ x: 300, y: 200 }, box, tip, 12, 4, 680).left).toBe(300 - tip.width / 2);
  });

  it("7. without a limit, the whole box is used, as before", () => {
    expect(placeTooltip({ x: 800, y: 200 }, box, tip, 12, 4).left).toBe(900 - 224 - 4);
  });
});

import { describe, expect, it } from "vitest";
import { aboutPercent } from "@/lib/aboutPercent";
import { compareDash } from "@/lib/compareDash";
import { toAriInput } from "@/lib/ari/ariInput";
import { DEMO_IDS, HIDDEN_PAIR_IDS, seedComparison, seedProjection } from "./ariFixtures";

// Lance, Dec 10 (b-chart-percent): the Compare "Where it led" figure may show its percentage on hover, tap or focus only.
// One helper, fed the same counts as "X of Y" and the people row. Always "about", except the two honest edges.
describe("aboutPercent: the share behind 'X of Y'", () => {
  it("1. rounds to a whole number, halves up", () => {
    expect(aboutPercent(2, 11)).toBe("about 18%");
    expect(aboutPercent(1, 8)).toBe("about 13%"); // 12.5
    expect(aboutPercent(1, 3)).toBe("about 33%");
    expect(aboutPercent(2, 3)).toBe("about 67%");
    expect(aboutPercent(7, 31)).toBe("about 23%");
  });

  it("2. exact ends: 0 of 5 is about 0%, 5 of 5 is about 100%", () => {
    expect(aboutPercent(0, 5)).toBe("about 0%");
    expect(aboutPercent(5, 5)).toBe("about 100%");
  });

  it("3. a nonzero count that rounds to 0 says 'under 1%'", () => {
    expect(aboutPercent(1, 300)).toBe("under 1%"); // 0.33
    expect(aboutPercent(1, 201)).toBe("under 1%"); // 0.497
    expect(aboutPercent(1, 200)).toBe("about 1%"); // 0.5 rounds up
  });

  it("4. a count below the total that rounds to 100 says 'over 99%'", () => {
    expect(aboutPercent(299, 300)).toBe("over 99%"); // 99.67
    expect(aboutPercent(200, 201)).toBe("over 99%"); // 99.502
    expect(aboutPercent(199, 200)).toBe("over 99%"); // 99.5 rounds up to 100
    expect(aboutPercent(99, 100)).toBe("about 99%");
  });

  it("5. 0 of 0 and bad counts show no percent", () => {
    expect(aboutPercent(0, 0)).toBeNull();
    expect(aboutPercent(3, 2)).toBeNull();
    expect(aboutPercent(-1, 4)).toBeNull();
    expect(aboutPercent(1.5, 4)).toBeNull();
  });

  it("6. no ranking words, ever", () => {
    for (const [x, y] of [[0, 3], [1, 300], [2, 11], [299, 300], [5, 5]]) {
      expect(aboutPercent(x, y)).not.toMatch(/best|better|worse|top|winner|high|low|great|poor/i);
    }
  });
});

describe("Where it led: the percent comes from the same counts as the chart", () => {
  const dashFor = (ids: string[]) => compareDash(seedComparison(ids), seedProjection(ids));

  it("7. each counted item carries the same counts as its X of Y, and they give its percent", () => {
    const led = dashFor(DEMO_IDS)[1];
    // The dash carries only the counts (no "%" in its data); the tip runs aboutPercent on them.
    expect(led.items.map((i) => [i.value, i.share && aboutPercent(i.share.count, i.share.total)])).toEqual([
      ["2 of 11", "about 18%"],
      ["6 of 7", "about 86%"],
      ["7 of 8", "about 88%"],
    ]);
  });

  it("8. 'Not enough reports yet.' shows no percent", () => {
    const hidden = dashFor(HIDDEN_PAIR_IDS)[1].items[0];
    expect(hidden.value).toBe("Not enough reports yet.");
    expect(hidden.share).toBeNull();
  });

  it("9. above 24 known answers (words only, no people row) the percent is still there", () => {
    const comparison = seedComparison(DEMO_IDS);
    const rows = comparison.rows.map((r) =>
      r.key === "outcome" ? { ...r, cells: r.cells.map((c, i) => (i === 0 ? { ...c, jobCount: 7, knownCount: 31 } : c)) } : r,
    ) as typeof comparison.rows;
    const item = compareDash({ ...comparison, rows }, seedProjection(DEMO_IDS))[1].items[0];
    expect(item.people).toBeNull();
    expect(item.share).toEqual({ count: 7, total: 31 });
    expect(aboutPercent(item.share!.count, item.share!.total)).toBe("about 23%");
  });

  it("10. the other boxes never carry a percent, and Ari's input never sees one", () => {
    const dash = dashFor(DEMO_IDS);
    for (const b of [dash[0], dash[2]]) expect(b.items.every((i) => i.share === null)).toBe(true);
    const ari = JSON.stringify(toAriInput(seedComparison(DEMO_IDS), seedProjection(DEMO_IDS)));
    expect(ari).not.toMatch(/%|percent|about \d/i);
  });
});

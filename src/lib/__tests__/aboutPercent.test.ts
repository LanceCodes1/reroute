import { describe, expect, it } from "vitest";
import { aboutPercent, whereItLedLabel, whereItLedParts, wholePercent } from "@/lib/aboutPercent";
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

// Lance, Dec 11 (b-chart-read, class dry-run feedback): the Where it led label shows the percent on screen as
// "6 of 7 (86%)": a whole number, no decimals, no "about". Same rounding and honest edges as aboutPercent.
describe("wholePercent and whereItLedLabel: the visible percent", () => {
  it("11. whole numbers, halves up, no decimals", () => {
    expect(wholePercent(6, 7)).toBe("86%");
    expect(wholePercent(2, 11)).toBe("18%");
    expect(wholePercent(7, 8)).toBe("88%"); // 87.5
    expect(wholePercent(1, 3)).toBe("33%");
  });

  it("12. exact ends and honest edges", () => {
    expect(wholePercent(0, 7)).toBe("0%");
    expect(wholePercent(7, 7)).toBe("100%");
    expect(wholePercent(1, 300)).toBe("under 1%");
    expect(wholePercent(299, 300)).toBe("over 99%");
  });

  it("13. nothing honest to show: null", () => {
    expect(wholePercent(0, 0)).toBeNull();
    expect(wholePercent(3, 2)).toBeNull();
    expect(wholePercent(-1, 4)).toBeNull();
    expect(wholePercent(1.5, 4)).toBeNull();
  });

  it("14. the label: 'X of Y (N%)' from the dash's own counts; no counts, no percent", () => {
    const led = compareDash(seedComparison(DEMO_IDS), seedProjection(DEMO_IDS))[1];
    expect(led.items.map(whereItLedLabel)).toEqual(["2 of 11 (18%)", "6 of 7 (86%)", "7 of 8 (88%)"]);
    const hidden = compareDash(seedComparison(HIDDEN_PAIR_IDS), seedProjection(HIDDEN_PAIR_IDS))[1].items[0];
    expect(whereItLedLabel(hidden)).toBe("Not enough reports yet.");
  });
});

// Lance, Dec 13 (a-compare-mid): "X of Y" stays bold; " (N%)" is drawn muted and normal weight. The parts join back to
// exactly the label, so on-screen text checks still match.
describe("whereItLedParts: the bold count and the muted percent", () => {
  it("15. splits '6 of 7 (86%)' into '6 of 7' and ' (86%)', and joins back to the label", () => {
    const led = compareDash(seedComparison(DEMO_IDS), seedProjection(DEMO_IDS))[1];
    const parts = led.items.map(whereItLedParts);
    expect(parts).toEqual([
      { count: "2 of 11", percent: " (18%)" },
      { count: "6 of 7", percent: " (86%)" },
      { count: "7 of 8", percent: " (88%)" },
    ]);
    for (const [i, item] of led.items.entries()) expect(parts[i].count + (parts[i].percent ?? "")).toBe(whereItLedLabel(item));
  });

  it("16. no counts, no percent part", () => {
    const hidden = compareDash(seedComparison(HIDDEN_PAIR_IDS), seedProjection(HIDDEN_PAIR_IDS))[1].items[0];
    expect(whereItLedParts(hidden)).toEqual({ count: "Not enough reports yet.", percent: null });
  });
});

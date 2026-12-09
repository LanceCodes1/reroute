import { describe, expect, it } from "vitest";
import { YEAR_ONE_NOTE, compareDash, countsSource } from "@/lib/compareDash";
import { toLongView } from "@/lib/ari/longViewInput";
import { DEMO_IDS, HIDDEN_PAIR_IDS, seedComparison, seedProjection } from "./ariFixtures";

// U49: three boxes above the chart, each listing every picked program in the same order with its chart marker and one
// big number taken from the existing code. No ranking, winner, percent or color meaning.
describe("compareDash", () => {
  const comparison = seedComparison(DEMO_IDS);
  const projection = seedProjection(DEMO_IDS);
  const dash = compareDash(comparison, projection);

  it("1. three boxes, in Lance's order and words", () => {
    expect(dash.map((b) => b.title)).toEqual(["Pay now", "Where it led", "Projected Year 1"]);
  });

  it("2. every box lists every picked program, in the comparison's order, with the chart's marker index", () => {
    for (const box of dash) {
      expect(box.items.map((i) => i.id)).toEqual(DEMO_IDS);
      expect(box.items.map((i) => i.marker)).toEqual(DEMO_IDS.map((id) => projection.paths.findIndex((p) => p.programId === id)));
    }
  });

  it("3. Pay now is formatPay's own line from the comparison (pay in its original unit)", () => {
    const pay = comparison.rows.find((r) => r.key === "pay")!.cells as string[];
    expect(dash[0].items.map((i) => i.value)).toEqual(pay);
    expect(dash[0].items.every((i) => i.detail === null)).toBe(true);
  });

  it("4. Where it led keeps counts: big 'X of Y', then 'got a job within 90 days of leaving'", () => {
    const cash = dash[1].items[0];
    expect(cash.value).toBe("2 of 11");
    expect(cash.detail).toBe("got a job within 90 days of leaving");
    expect(`${cash.value} ${cash.detail}`).toBe("2 of 11 got a job within 90 days of leaving");
    expect(dash[1].note).toBe("Got a job within 90 days of leaving"); // said once on screen; each line keeps it for screen readers
  });

  it("5. too few reports: 'Not enough reports yet.', never a count", () => {
    const hidden = compareDash(seedComparison(HIDDEN_PAIR_IDS), seedProjection(HIDDEN_PAIR_IDS))[1].items[0];
    expect(hidden.value).toBe("Not enough reports yet.");
    expect(hidden.detail).toBeNull();
  });

  it("6. Projected Year 1 is the long view's Year 1 total, says it's a projection, and jobs keep 'if hired'", () => {
    const lv = toLongView(projection);
    expect(dash[2].items.map((i) => i.value)).toEqual(lv.paths.map((p) => p.year1Total ?? "Not enough info"));
    expect(dash[2].note).toBe(YEAR_ONE_NOTE);
    expect(YEAR_ONE_NOTE).toMatch(/projected from sample data/);
    expect(dash[2].items[1].name).toBe("Overnight Resident Aide (if hired)");
    expect(dash[2].items[0].value).toBe("$11,930"); // CashOut Crew, pinned (Months 1–12 of the long view)
    expect(dash[0].items[1].name).toBe("Overnight Resident Aide");
  });

  it("7. unknown is never $0: an unknown Year 1 total says so in words", () => {
    const unknown = structuredClone(projection);
    unknown.paths[0].months = unknown.paths[0].months.map((m) => (m.month === 4 ? { ...m, low: null, mid: null, high: null } : m));
    expect(compareDash(comparison, unknown)[2].items[0].value).toBe("Not enough info");
  });

  it("8. no projection (it failed): Year 1 says 'Not available right now' (a failure, not missing data); the other boxes still work", () => {
    const d = compareDash(comparison, null);
    expect(d[2].items.map((i) => i.value)).toEqual(["Not available right now", "Not available right now", "Not available right now"]);
    expect(d[2].items.map((i) => i.marker)).toEqual([0, 1, 2]);
    expect(d[0].items.map((i) => i.value)).toEqual(dash[0].items.map((i) => i.value));
  });

  it("9. nothing ranks: no %, no best/winner/most words anywhere", () => {
    const all = JSON.stringify(dash);
    expect(all).not.toMatch(/%|best|winner|most|top pick|#1/i);
  });
});

// Release 2 (Lance): right under the chart, where the counts come from: who approved or verified the reports (existing
// wording, without repeating any count), each program's most recent exit, and that unknown answers aren't counted as no.
describe("countsSource", () => {
  const comparison = seedComparison(DEMO_IDS);
  const projection = seedProjection(DEMO_IDS);
  const src = countsSource(comparison, projection);

  it("10. the heading and the existing approval and unknown wording", () => {
    expect(src.title).toBe("Where these counts come from");
    expect(src.approved).toBe("Navigator-approved reports from people who left at least 90 days ago.");
    expect(src.unknown).toBe("Unknown answers aren't counted as no.");
  });

  it("11. each program, in order with its marker: who verified (existing words, no numbers) and the most recent exit", () => {
    expect(src.programs.map((p) => p.id)).toEqual(DEMO_IDS);
    expect(src.programs.map((p) => p.marker)).toEqual([0, 1, 2]);
    expect(src.programs.map((p) => p.text)).toEqual([
      "self-reported; most recent exit Jul 2026",
      "org-confirmed and self-reported; most recent exit Jul 2026",
      "navigator-verified and self-reported; most recent exit Jul 2026",
    ]);
  });

  it("12. never repeats a count: no digits except the exit year", () => {
    for (const p of src.programs) expect(p.text.replace(/\b20\d\d\b/, "")).not.toMatch(/\d/);
  });

  it("13. too few reports: says so, with no verifier or date", () => {
    const hidden = countsSource(seedComparison(HIDDEN_PAIR_IDS), seedProjection(HIDDEN_PAIR_IDS)).programs[0];
    expect(hidden.text).toBe("not enough reports yet");
  });
});

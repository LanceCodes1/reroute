import { describe, expect, it } from "vitest";
import { chartTakeaway } from "@/lib/pathChart/takeaway";
import { PROJECTION_LABEL, PROJECTION_MONTHS, type PathProjection } from "@/lib/projection/types";
import { DEMO_IDS, HIDDEN_PAIR_IDS, seedProjection } from "./ariFixtures";

// Lance, Dec 11 (b-chart-read): one plain sentence per program under the chart, written by code from the chart's own
// numbers (never Ari). It names each line's shape: pays from Month 1 or starts at $0; stays flat, climbs or drops; and
// when. "if hired" when the pay depends on a hire. No digits that aren't already on the chart, no ranking.

// Dollars per chart month (1–12, then Years 2, 3, 5); null = unknown.
function path(name: string, dollars: (number | null)[], weeks: number | null = null, id = name): PathProjection {
  return {
    programId: id,
    name,
    months: PROJECTION_MONTHS.map((month, i) => {
      const d = dollars[i] ?? null;
      return d === null ? { month, low: null, mid: null, high: null } : { month, low: d * 100, mid: d * 100, high: d * 100 };
    }),
    stops: [],
    effort: { level: null, hoursPerWeek: null, weeks },
    verification: "VERIFIED",
    hidden: false,
    label: PROJECTION_LABEL,
  };
}
const flat = (d: number) => Array(15).fill(d);
const FLAT = path("Flat Works", flat(2000), 52);
const CLIMB = path("Climb Corps", [1500, 1500, 1500, 1500, 1500, 1500, 2600, 2600, 2600, 2600, 2600, 2600, 2700, 2800, 3000], 26);
const ZERO = path("Zero Start", [0, 0, 0, 0, 0, 0, 0, 0, 3900, 3900, 3900, 3900, 4100, 4300, 4700], 34);
const DROP = path("Drop Shop", [3800, 3200, 490, 490, 490, 490, 490, 490, 490, 490, 490, 490, 500, 510, 520], 8);

// Every digit run in the sentence must be a chart label already on screen: Months 1–12, Years 2, 3, 5, and $0.
const ON_SCREEN = new Set(["1", "2", "3", "4", "5", "6", "7", "8", "9", "10", "11", "12", "$0"]);
function digitsOk(text: string, names: string[]) {
  const stripped = names.reduce((t, n) => t.split(n).join(""), text);
  return (stripped.match(/\$?\d+(?:[,.]\d+)*/g) ?? []).every((d) => ON_SCREEN.has(d));
}
const NO_RANKING = /best|better|worse|most|least|more than|less than|top|winner|rank|#1|recommend|%|percent/i;

describe("chartTakeaway: the sentence under the chart", () => {
  it("1. flat: pays from Month 1 and stays about flat", () => {
    expect(chartTakeaway([FLAT, CLIMB], {})).toContain("Flat Works pays from Month 1 and stays about flat.");
  });

  it("2. climbing: pays from Month 1 and climbs at the month it rises (if hired, after the program ends)", () => {
    expect(chartTakeaway([FLAT, CLIMB], {})).toContain("Climb Corps pays from Month 1 and climbs at Month 7, if hired.");
  });

  it("3. starts at $0: starts at $0 and climbs at its first paid month; a training's climb is a hire", () => {
    expect(chartTakeaway([ZERO, FLAT], { "Zero Start": "TRAINING" })).toContain("Zero Start starts at $0 and climbs at Month 9, if hired.");
  });

  it("4. drops: pays from Month 1, then drops at the month it falls", () => {
    expect(chartTakeaway([DROP, FLAT], {})).toContain("Drop Shop pays from Month 1, then drops at Month 3.");
  });

  it("5. a job's whole line holds only if hired", () => {
    expect(chartTakeaway([FLAT, DROP], { "Flat Works": "JOB" })).toContain("Flat Works pays from Month 1 and stays about flat, if hired.");
  });

  it("6. a paid program whose stipend starts late is not a hire", () => {
    const late = path("Late Pay", [0, 1800, 1800, 1800, 1800, 1800, null, null, null, null, null, null, null, null, null], 26);
    expect(chartTakeaway([late, FLAT], { "Late Pay": "PAID_PROGRAM" })).toContain("Late Pay starts at $0 and climbs at Month 2.");
  });

  it("7. unknown months are never read as $0; no pay at all says so", () => {
    const none = path("No Figures", Array(15).fill(null));
    const gap = path("Gap Start", [null, null, 1200, 1200, 1200, 1200, 1200, 1200, 1200, 1200, 1200, 1200, null, null, null]);
    const text = chartTakeaway([none, gap], {});
    expect(text).toContain("No Figures has no pay figures yet.");
    // Review (Dec 11): a line that starts late or stops early says so; it never reads as $0 or as flat to Year 5.
    expect(text).toContain("Gap Start's pay isn't known before Month 3. It pays from Month 3 and stays about flat. Its pay isn't known after Month 12.");
  });

  it("7b. a training whose pay after it is unknown (e.g. hidden): starts at $0, then unknown, never 'stays at $0'", () => {
    const hiddenTraining = path("Hidden Training", [0, 0, 0, 0, 0, 0, ...Array(9).fill(null)], 26);
    const text = chartTakeaway([hiddenTraining, FLAT], { "Hidden Training": "TRAINING" });
    expect(text).toContain("Hidden Training starts at $0. Its pay isn't known after Month 6.");
    expect(text).not.toMatch(/stays at \$0/);
  });

  it("7c. a paid program known only during the program: flat, then unknown after", () => {
    const short = path("Short Stipend", [2000, 2000, 2000, 2000, 2000, 2000, ...Array(9).fill(null)], 26);
    expect(chartTakeaway([short, FLAT], {})).toContain("Short Stipend pays from Month 1 and stays about flat. Its pay isn't known after Month 6.");
  });

  it("7d. pay known only after the program (stipend unknown) is a hire, and the unknown start is named", () => {
    const unpriced = path("Unpriced Stipend", [...Array(6).fill(null), ...Array(9).fill(3000)], 26);
    expect(chartTakeaway([unpriced, FLAT], { "Unpriced Stipend": "PAID_PROGRAM" })).toContain(
      "Unpriced Stipend's pay isn't known before Month 7. It pays from Month 7 and stays about flat, if hired.",
    );
  });

  it("7e. a whole line known at $0 stays at $0; under 50 cents is $0 everywhere", () => {
    expect(chartTakeaway([path("All Zero", flat(0)), FLAT], {})).toContain("All Zero stays at $0.");
    const tiny = path("Tiny Start", [0.004, ...Array(14).fill(0.004)]);
    expect(chartTakeaway([tiny, FLAT], {})).toContain("Tiny Start stays at $0.");
  });

  it("8. two programs: one sentence each, in the chart's order", () => {
    const text = chartTakeaway([FLAT, ZERO], {});
    // Zero Start runs 34 weeks (8 months), so its Month 9 climb is the pay after the program: a hire.
    expect(text).toBe("Flat Works pays from Month 1 and stays about flat. Zero Start starts at $0 and climbs at Month 9, if hired.");
  });

  it("9. three programs: one sentence each, in the chart's order", () => {
    const text = chartTakeaway([DROP, CLIMB, ZERO], { "Zero Start": "TRAINING" });
    expect(text).toBe(
      "Drop Shop pays from Month 1, then drops at Month 3. Climb Corps pays from Month 1 and climbs at Month 7, if hired. " +
        "Zero Start starts at $0 and climbs at Month 9, if hired.",
    );
  });

  it("10. the demo trio, from the seed's own projection", () => {
    const data = seedProjection(DEMO_IDS);
    expect(chartTakeaway(data.paths, data.pathTypes)).toBe(
      "CashOut Crew pays from Month 1, then drops at Month 3. Overnight Resident Aide pays from Month 1 and stays about flat, if hired. " +
        "Peer Support Specialist Scholarship starts at $0 and climbs at Month 7, if hired.",
    );
  });

  it("11. no digits that aren't on the chart, and no ranking or percent words", () => {
    const sets = [[FLAT, CLIMB], [ZERO, DROP, FLAT], seedProjection(DEMO_IDS).paths, seedProjection(HIDDEN_PAIR_IDS).paths];
    for (const paths of sets) {
      const text = chartTakeaway(paths, { "Zero Start": "TRAINING" });
      expect(digitsOk(text, paths.map((p) => p.name)), text).toBe(true);
      expect(text).not.toMatch(NO_RANKING);
    }
  });

  it("12. later years use the chart's own labels (Year 2, 3, 5)", () => {
    const late = path("Year Climber", [...Array(12).fill(1000), 2000, 2100, 2200], 52);
    expect(chartTakeaway([late, FLAT], { "Year Climber": "PAID_PROGRAM" })).toContain("Year Climber pays from Month 1 and climbs at Year 2, if hired.");
  });
});

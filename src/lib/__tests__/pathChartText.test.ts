import { describe, it, expect } from "vitest";
import { formatMonthLabel, groupStops, stopLine, stopTableLine } from "@/lib/pathChart/stopLabels";
import { effortBadge, formatEffort } from "@/lib/pathChart/effortText";
import { summaryItems } from "@/lib/pathChart/summaryText";
import { formatMoneyCents } from "@/lib/pathChart/formatMoney";
import { PROJECTION_LABEL, type PathProjection, type PathStop } from "@/lib/projection/types";

const stop = (type: PathStop["type"], month: number, count: number, outOf: number): PathStop => ({
  type,
  month,
  count,
  outOf,
  share: count / outOf,
});

describe("stopLine", () => {
  it("states counts only, never a percent", () => {
    expect(stopLine(stop("LEFT_EARLY", 3, 2, 8))).toBe("2 of 8 left early here");
    expect(stopLine(stop("NO_JOB_YET", 12, 1, 8))).toBe("1 of 8 had no job yet here");
    expect(stopLine(stop("JOB_ENDED", 24, 3, 8))).toBe("3 of 8 had a job end here");
    for (const t of ["LEFT_EARLY", "NO_JOB_YET", "JOB_ENDED"] as const) expect(stopLine(stop(t, 1, 1, 5))).not.toMatch(/%|percent/i);
  });
});

describe("stopTableLine", () => {
  it("counts first, then the month, for the screen-reader table", () => {
    expect(stopTableLine(stop("LEFT_EARLY", 2, 2, 8))).toBe("2 of 8 left early, Month 2");
    expect(stopTableLine(stop("NO_JOB_YET", 12, 1, 8))).toBe("1 of 8 had no job yet, Month 12");
    expect(stopTableLine(stop("JOB_ENDED", 24, 3, 8))).toBe("3 of 8 had a job end, Year 2");
  });
  it("never shows a percent", () => {
    expect(stopTableLine(stop("LEFT_EARLY", 2, 2, 8))).not.toMatch(/%|percent/i);
  });
});

describe("formatMonthLabel", () => {
  it("Year 1 months are 'Month n'; checkpoints are 'Year n'", () => {
    expect(formatMonthLabel(1)).toBe("Month 1");
    expect(formatMonthLabel(12)).toBe("Month 12");
    expect(formatMonthLabel(24)).toBe("Year 2");
    expect(formatMonthLabel(36)).toBe("Year 3");
    expect(formatMonthLabel(60)).toBe("Year 5");
    expect(formatMonthLabel(18)).toBe("Month 18");
  });
});

describe("groupStops", () => {
  it("merges stops at the same month into one marker, in month order", () => {
    const groups = groupStops([
      stop("LEFT_EARLY", 6, 2, 8),
      stop("NO_JOB_YET", 3, 1, 8),
      stop("JOB_ENDED", 6, 1, 8),
    ]);
    expect(groups.map((g) => g.month)).toEqual([3, 6]);
    expect(groups[1].heading).toBe("Month 6");
    expect(groups[1].lines).toEqual(["2 of 8 left early here", "1 of 8 had a job end here"]);
  });
  it("no stops, no markers", () => {
    expect(groupStops([])).toEqual([]);
  });
});

describe("formatEffort", () => {
  it("joins hours, weeks and level", () => {
    expect(formatEffort({ level: "Medium", hoursPerWeek: 10, weeks: 12 })).toBe("10 hrs/week · 12 weeks · Medium");
  });
  it("singular units", () => {
    expect(formatEffort({ level: "Light", hoursPerWeek: 1, weeks: 1 })).toBe("1 hr/week · 1 week · Light");
  });
  it("missing parts say Not specified, never a guess", () => {
    expect(formatEffort({ level: null, hoursPerWeek: null, weeks: 8 })).toBe("Hours not specified · 8 weeks · Level not specified");
    expect(formatEffort({ level: null, hoursPerWeek: null, weeks: null })).toBe("Effort not specified");
  });
});

describe("formatEffort: whole hours and JOB length", () => {
  it("rounds hours per week to a whole number, never a decimal", () => {
    expect(formatEffort({ level: "Heavy", hoursPerWeek: 23.1, weeks: 8 })).toBe("23 hrs/week · 8 weeks · Heavy");
    expect(formatEffort({ level: "Heavy", hoursPerWeek: 37.5, weeks: 8 })).toBe("38 hrs/week · 8 weeks · Heavy");
    expect(formatEffort({ level: "Light", hoursPerWeek: 1.2, weeks: 2 })).toBe("1 hr/week · 2 weeks · Light");
  });
  it("JOB paths have no set length: 'Ongoing', not 'Length not specified'", () => {
    expect(formatEffort({ level: "Heavy", hoursPerWeek: 40, weeks: null }, "JOB")).toBe("40 hrs/week · Ongoing · Heavy");
    expect(formatEffort({ level: null, hoursPerWeek: null, weeks: null }, "JOB")).toBe("Hours not specified · Ongoing · Level not specified");
  });
  it("other path types still say Length not specified", () => {
    expect(formatEffort({ level: "Heavy", hoursPerWeek: 40, weeks: null }, "PAID_PROGRAM")).toBe("40 hrs/week · Length not specified · Heavy");
  });
});

describe("effortBadge", () => {
  it("shows the level, or Not specified", () => {
    expect(effortBadge({ level: "Heavy", hoursPerWeek: 40, weeks: 10 })).toBe("Heavy");
    expect(effortBadge({ level: null, hoursPerWeek: null, weeks: null })).toBe("Not specified");
  });
});

function path(id: string): PathProjection {
  return {
    programId: id,
    name: `Path ${id}`,
    months: [],
    stops: [],
    effort: { level: null, hoursPerWeek: null, weeks: null },
    verification: "UNVERIFIED",
    hidden: false,
    label: PROJECTION_LABEL,
  };
}

describe("summaryItems", () => {
  const paths = [path("a"), path("b"), path("c")];
  // Labels changed Dec 6, 2026 (U24): first "Money now" / "First-year earnings" / "Long-term potential", then Lance's
  // wording, Dec 6: "Most money now" / "Most in year one" / "Most long-term". Same three summaries and path names;
  // Ari's own summary lines keep their wording (Ari logic unchanged).
  it("labels the three summaries with path names; no 'best' wording", () => {
    const items = summaryItems({ mostToday: ["a"], mostAtYear1: ["b"], mostAtYear5: ["c"] }, paths);
    expect(items).toEqual([
      { label: "Most money now", value: "Path a" },
      { label: "Most in year one", value: "Path b" },
      { label: "Most long-term", value: "Path c" },
    ]);
    expect(JSON.stringify(items)).not.toMatch(/best|score|rank/i);
  });
  it("lists every tied path", () => {
    const items = summaryItems({ mostToday: ["a", "b"], mostAtYear1: ["a", "b", "c"], mostAtYear5: [] }, paths);
    expect(items[0].value).toBe("Path a and Path b");
    expect(items[1].value).toBe("Path a, Path b and Path c");
  });
  it("JOB paths say 'if hired' next to their name (they skip the hire rate)", () => {
    const items = summaryItems({ mostToday: ["a"], mostAtYear1: ["a", "b"], mostAtYear5: ["b"] }, paths, { a: "JOB", b: "PAID_PROGRAM" });
    expect(items[0].value).toBe("Path a (if hired)");
    expect(items[1].value).toBe("Path a (if hired) and Path b");
    expect(items[2].value).toBe("Path b");
  });
  it("empty means not enough info", () => {
    expect(summaryItems({ mostToday: [], mostAtYear1: [], mostAtYear5: [] }, paths)[2].value).toBe("Not enough info");
  });
});

describe("formatMoneyCents", () => {
  it("whole dollars with a thousands separator", () => {
    expect(formatMoneyCents(0)).toBe("$0");
    expect(formatMoneyCents(123400)).toBe("$1,234");
    expect(formatMoneyCents(123450)).toBe("$1,235"); // rounds to the nearest dollar for display
  });
  it("unknown is a word, not $0", () => {
    expect(formatMoneyCents(null)).toBe("Not enough info");
  });
});

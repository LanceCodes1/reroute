import { describe, it, expect } from "vitest";
import { projectPath } from "@/lib/projection/projectPath";
import {
  PROJECTION_LABEL,
  PROJECTION_MONTHS,
  type MonthProjection,
  type PathProjection,
  type ProjectionProgram,
  type ProjectionReport,
} from "@/lib/projection/types";

// Rules these tests pin down (all money in integer cents per month):
// - Month 1 is the program's first month. A month is 365/12 days; program months = ceil(durationDays / (365/12)).
// - Program pay accrues per day and is rounded on the running total, so the months add up exactly.
//   hourly = rate × hours/week ÷ 7 per day; week ÷ 7; two_weeks ÷ 14; month ÷ (365/12); total/milestone ÷ durationDays.
// - hours/week = hoursPerWeek, or totalHours ÷ (durationDays / 7) when hoursPerWeek is empty.
// - A delayed first payment is late, not lost: pay earned before firstPayAfterDays lands in the month the first
//   payment falls in (month ceil(firstPayAfterDays / (365/12))).
// - After the program (to month 12): wage × hoursAfterPerWeek × 365/84 weeks per month × hire rate (X of Y known).
//   One month length everywhere, so a $600/week stipend and a $600/week job show the same monthly pay.
// - Months 24/36/60: that after-program value × (1 + growth)^(years after Year 1). Missing growth → null.
// - TRAINING pays $0 during the program. JOB earns its own pay from month 1 (no program phase, no hire rate).
// - Fewer than 3 known answers → hidden: outcome-based numbers (after-program months, stops) are null/empty.
// - Stops count only approved reports whose exit is 90+ days before now (same maturity rule as programOutcomes).
// - Effort: Light < 20 hrs/week, Medium 20–34, Heavy 35+. Programs shorter than 7 days use totalHours as the
//   effort hours (not scaled to a week), and show hoursPerWeek as null.

const NOW = new Date("2026-12-04T20:00:00Z");
const MATURED_EXIT = new Date("2026-06-15T19:00:00Z"); // well past 90 days before NOW
const DAYS_PER_MONTH = 365 / 12;
const WEEKS_PER_MONTH = 365 / 84;
// Monthly pay from an hourly wage, before rounding.
const wageMonth = (cents: number, hours: number, rate = 1) => cents * hours * WEEKS_PER_MONTH * rate;
const AFTER_WAGE_MONTHS = [4, 5, 6, 7, 8, 9, 10, 11, 12];

function program(overrides: Partial<ProjectionProgram> = {}): ProjectionProgram {
  return {
    id: "prog-test",
    name: "Test Path",
    status: "active",
    payType: "per_period",
    payAmountCents: 60000, // $600
    payMaxAmountCents: null,
    payPeriod: "week",
    pathType: "PAID_PROGRAM",
    durationDays: 84, // 12 weeks → program months 1–3
    totalHours: null,
    hoursPerWeek: 30,
    firstPayAfterDays: 0,
    wageAfterLowCents: 2000, // $20/hr
    wageAfterHighCents: 2400, // $24/hr
    hoursAfterPerWeek: 40,
    yearlyGrowthBps: 300,
    verificationStatus: "UNVERIFIED",
    ...overrides,
  };
}

function report(job: "yes" | "no" | "unknown", extra: Partial<ProjectionReport> = {}): ProjectionReport {
  return {
    status: "approved",
    jobWithin90Days: job,
    exitDate: MATURED_EXIT,
    verification: "self_reported",
    leftEarlyMonth: null,
    jobEndedMonth: null,
    ...extra,
  };
}

// 3 of 4 known answers got a job → hire rate 0.75.
const FOUR_KNOWN = [report("yes"), report("yes"), report("yes"), report("no")];

const month = (p: PathProjection, m: number): MonthProjection => {
  const found = p.months.find((x) => x.month === m);
  if (!found) throw new Error(`month ${m} missing`);
  return found;
};
const mids = (p: PathProjection, ms: number[]) => ms.map((m) => month(p, m).mid);
const sumMid = (p: PathProjection, from: number, to: number) =>
  p.months.filter((x) => x.month >= from && x.month <= to).reduce((s, x) => s + (x.mid ?? 0), 0);

describe("projectPath: shape", () => {
  it("1. returns months 1–12, 24, 36, 60, the fixed label, and passes id, name, verification through", () => {
    const p = projectPath(program({ verificationStatus: "VERIFIED" }), FOUR_KNOWN, NOW);
    expect(p.months.map((m) => m.month)).toEqual([...PROJECTION_MONTHS]);
    expect(p.label).toBe(PROJECTION_LABEL);
    expect(p.label).toBe("Projection from sample data — not a promise");
    expect(p.programId).toBe("prog-test");
    expect(p.name).toBe("Test Path");
    expect(p.verification).toBe("VERIFIED");
    expect(p.hidden).toBe(false);
  });
});

describe("projectPath: program phase (stipend)", () => {
  it("2. a weekly $600 stipend for 84 days pays exactly 12 × $600 across months 1–3, by days in each month", () => {
    const p = projectPath(program(), FOUR_KNOWN, NOW);
    expect(sumMid(p, 1, 3)).toBe(720000);
    // Months 1 and 2 are full months; month 3 has the remaining 23 days.
    expect(month(p, 1).mid).toBe(260714);
    expect(month(p, 2).mid).toBe(260715);
    expect(month(p, 3).mid).toBe(198571);
  });

  it("3. a fixed stipend has low = mid = high during the program", () => {
    const p = projectPath(program(), FOUR_KNOWN, NOW);
    for (const m of [1, 2, 3]) {
      expect(month(p, m).low).toBe(month(p, m).mid);
      expect(month(p, m).high).toBe(month(p, m).mid);
    }
  });

  it("4. every-2-weeks and monthly stipends use their period", () => {
    const biweekly = projectPath(program({ payPeriod: "two_weeks", payAmountCents: 120000 }), FOUR_KNOWN, NOW);
    expect(sumMid(biweekly, 1, 3)).toBe(720000); // 6 payments of $1,200 over 12 weeks
    const monthly = projectPath(
      program({ payPeriod: "month", payAmountCents: 250000, durationDays: 365 }),
      FOUR_KNOWN,
      NOW,
    );
    for (const m of [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]) expect(month(monthly, m).mid).toBe(250000);
  });

  it("5. an hourly program pays rate × hours/week, and a pay range gives low < high", () => {
    const p = projectPath(
      program({ payType: "hourly", payAmountCents: 2000, payMaxAmountCents: 2500, payPeriod: null, hoursPerWeek: 30 }),
      FOUR_KNOWN,
      NOW,
    );
    expect(month(p, 1).low).toBe(Math.round(((2000 * 30) / 7) * DAYS_PER_MONTH));
    expect(month(p, 1).high).toBe(Math.round(((2500 * 30) / 7) * DAYS_PER_MONTH));
    expect(month(p, 1).low!).toBeLessThan(month(p, 1).high!);
  });

  it("6. total pay is spread evenly across the program's days and adds up exactly", () => {
    const p = projectPath(
      program({ payType: "total", payAmountCents: 300000, payPeriod: null, durationDays: 70 }),
      FOUR_KNOWN,
      NOW,
    );
    expect(sumMid(p, 1, 3)).toBe(300000);
    expect(month(p, 1).mid).toBe(130357);
    expect(month(p, 2).mid).toBe(130357);
    expect(month(p, 3).mid).toBe(39286);
  });

  it("7. milestone pay is spread the same way as total pay", () => {
    const milestone = projectPath(
      program({ payType: "milestone", payAmountCents: 300000, payPeriod: null, durationDays: 70 }),
      FOUR_KNOWN,
      NOW,
    );
    const total = projectPath(
      program({ payType: "total", payAmountCents: 300000, payPeriod: null, durationDays: 70 }),
      FOUR_KNOWN,
      NOW,
    );
    expect(mids(milestone, [1, 2, 3])).toEqual(mids(total, [1, 2, 3]));
  });

  it("8. non-cash pays 0 during the program; not specified is unknown (null), never a guess", () => {
    const nonCash = projectPath(program({ payType: "non_cash", payAmountCents: null, payPeriod: null }), FOUR_KNOWN, NOW);
    expect(mids(nonCash, [1, 2, 3])).toEqual([0, 0, 0]);
    const unknown = projectPath(
      program({ payType: "not_specified", payAmountCents: null, payPeriod: null }),
      FOUR_KNOWN,
      NOW,
    );
    expect(mids(unknown, [1, 2, 3])).toEqual([null, null, null]);
  });
});

describe("projectPath: durations and hours", () => {
  it("9. a 1-day program pays only into month 1, and the after-program wage starts in month 2", () => {
    const p = projectPath(
      program({ payType: "total", payAmountCents: 15000, payPeriod: null, durationDays: 1, hoursPerWeek: null, totalHours: 8 }),
      FOUR_KNOWN,
      NOW,
    );
    expect(month(p, 1).mid).toBe(15000);
    expect(month(p, 2).mid).toBe(Math.round(wageMonth(2200, 40, 0.75)));
  });

  it("10. totalHours with no hoursPerWeek derives hours/week (400 hours over 70 days = 40/week)", () => {
    const p = projectPath(
      program({ payType: "hourly", payAmountCents: 2000, payPeriod: null, durationDays: 70, hoursPerWeek: null, totalHours: 400 }),
      FOUR_KNOWN,
      NOW,
    );
    expect(p.effort.hoursPerWeek).toBe(40);
    expect(sumMid(p, 1, 3)).toBe(2000 * 400); // every program hour paid once
  });

  it("11. hoursPerWeek wins over totalHours when both are set", () => {
    const p = projectPath(program({ hoursPerWeek: 25, totalHours: 400, durationDays: 70 }), FOUR_KNOWN, NOW);
    expect(p.effort.hoursPerWeek).toBe(25);
  });
});

describe("projectPath: first payment is late, not lost", () => {
  it("12. firstPayAfterDays over 30 means month 1 pays 0", () => {
    const p = projectPath(program({ firstPayAfterDays: 31 }), FOUR_KNOWN, NOW);
    expect(month(p, 1).mid).toBe(0);
    expect(month(p, 1).low).toBe(0);
    expect(month(p, 1).high).toBe(0);
  });

  it("13. firstPayAfterDays of 30 still pays in month 1", () => {
    const p = projectPath(program({ firstPayAfterDays: 30 }), FOUR_KNOWN, NOW);
    expect(month(p, 1).mid).toBe(260714);
  });

  it("14. weekly stipend, first pay after 45 days: month 1 = 0, month 2 catches up, Year 1 total unchanged", () => {
    const late = projectPath(program({ firstPayAfterDays: 45 }), FOUR_KNOWN, NOW);
    const onTime = projectPath(program({ firstPayAfterDays: 0 }), FOUR_KNOWN, NOW);
    expect(month(late, 1).mid).toBe(0);
    expect(month(late, 2).mid).toBe(month(onTime, 1).mid! + month(onTime, 2).mid!);
    expect(month(late, 3).mid).toBe(month(onTime, 3).mid);
    expect(sumMid(late, 1, 12)).toBe(sumMid(onTime, 1, 12));
    for (const key of ["low", "high"] as const) {
      const sum = (p: PathProjection) => p.months.filter((m) => m.month <= 12).reduce((s, m) => s + (m[key] ?? 0), 0);
      expect(sum(late)).toBe(sum(onTime));
    }
  });

  it("15b. late pay landing after the program still shows when the after-wage is hidden (no reports)", () => {
    // $600/week for 14 days = $1,200 owed; first pay at day 45 lands in month 2, after the program ends.
    const p = projectPath(program({ durationDays: 14, firstPayAfterDays: 45 }), [], NOW);
    expect(p.hidden).toBe(true);
    expect(month(p, 1)).toEqual({ month: 1, low: 0, mid: 0, high: 0 });
    expect(month(p, 2)).toEqual({ month: 2, low: 120000, mid: 120000, high: 120000 });
    expect(month(p, 3).mid).toBeNull();
  });

  it("15c. ...and when the after-wage is unknown on a path that isn't hidden", () => {
    const p = projectPath(program({ durationDays: 14, firstPayAfterDays: 45, hoursAfterPerWeek: null }), FOUR_KNOWN, NOW);
    expect(month(p, 2)).toEqual({ month: 2, low: 120000, mid: 120000, high: 120000 });
  });

  it("15d. ...and is added to a known after-wage in that month", () => {
    const p = projectPath(program({ durationDays: 14, firstPayAfterDays: 45 }), FOUR_KNOWN, NOW);
    expect(month(p, 2).mid).toBe(120000 + Math.round(wageMonth(2200, 40, 0.75)));
    expect(month(p, 3).mid).toBe(Math.round(wageMonth(2200, 40, 0.75)));
  });

  it("15. a missing firstPayAfterDays means no delay", () => {
    const p = projectPath(program({ firstPayAfterDays: null }), FOUR_KNOWN, NOW);
    expect(month(p, 1).mid).toBe(260714);
  });
});

describe("projectPath: after the program", () => {
  it("16. months after the program pay the wage range × hours × weeks per month × that program's hire rate (3 of 4)", () => {
    const p = projectPath(program(), FOUR_KNOWN, NOW);
    for (const m of AFTER_WAGE_MONTHS) {
      expect(month(p, m).low).toBe(260714); // $20 × 40 × 365/84 × 3/4
      expect(month(p, m).mid).toBe(286786); // $22
      expect(month(p, m).high).toBe(312857); // $24
    }
  });

  it("17. a different hire rate changes only the after-program months", () => {
    const half = projectPath(program(), [report("yes"), report("yes"), report("no"), report("no")], NOW);
    const p = projectPath(program(), FOUR_KNOWN, NOW);
    expect(mids(half, [1, 2, 3])).toEqual(mids(p, [1, 2, 3]));
    expect(month(half, 4).mid).toBe(Math.round(wageMonth(2200, 40, 0.5)));
  });

  it("18. Years 2, 3 and 5 grow the after-program value by the yearly growth (300 bps)", () => {
    const p = projectPath(program(), FOUR_KNOWN, NOW);
    expect(month(p, 24).mid).toBe(Math.round(wageMonth(2200, 40, 0.75) * 1.03));
    expect(month(p, 36).mid).toBe(Math.round(wageMonth(2200, 40, 0.75) * 1.03 ** 2));
    expect(month(p, 60).mid).toBe(Math.round(wageMonth(2200, 40, 0.75) * 1.03 ** 4));
    expect(month(p, 60).low).toBe(Math.round(wageMonth(2000, 40, 0.75) * 1.03 ** 4));
    expect(month(p, 60).high).toBe(Math.round(wageMonth(2400, 40, 0.75) * 1.03 ** 4));
  });

  it("19. missing growth → Years 2, 3, 5 are null (not flat)", () => {
    const p = projectPath(program({ yearlyGrowthBps: null }), FOUR_KNOWN, NOW);
    for (const m of [24, 36, 60]) expect(month(p, m)).toEqual({ month: m, low: null, mid: null, high: null });
  });

  it("20. missing wage or hours after → after-program months are null, program months still shown", () => {
    for (const missing of [{ wageAfterLowCents: null, wageAfterHighCents: null }, { hoursAfterPerWeek: null }]) {
      const p = projectPath(program(missing), FOUR_KNOWN, NOW);
      expect(mids(p, [1, 2, 3])).toEqual([260714, 260715, 198571]);
      for (const m of [...AFTER_WAGE_MONTHS, 24, 36, 60]) expect(month(p, m).mid).toBeNull();
    }
  });

  it("21. only a high wage given → low and high both use it (no invented spread)", () => {
    const p = projectPath(program({ wageAfterLowCents: null }), FOUR_KNOWN, NOW);
    expect(month(p, 4).low).toBe(312857);
    expect(month(p, 4).high).toBe(312857);
  });
});

describe("projectPath: path types", () => {
  it("22. TRAINING pays $0 during the program, then the after-program wage", () => {
    const p = projectPath(program({ pathType: "TRAINING" }), FOUR_KNOWN, NOW);
    for (const m of [1, 2, 3]) expect(month(p, m)).toEqual({ month: m, low: 0, mid: 0, high: 0 });
    expect(month(p, 4).mid).toBe(286786);
  });

  it("23. JOB earns its own pay from month 1: no program phase, no hire rate, shown even with no reports", () => {
    const p = projectPath(
      program({ pathType: "JOB", payType: "hourly", payAmountCents: 2000, payMaxAmountCents: 2400, payPeriod: null, durationDays: null, hoursPerWeek: 40 }),
      [],
      NOW,
    );
    const monthly = (cents: number) => Math.round(wageMonth(cents, 40));
    for (const m of [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]) {
      expect(month(p, m)).toEqual({ month: m, low: monthly(2000), mid: monthly(2200), high: monthly(2400) });
    }
    expect(month(p, 24).mid).toBe(Math.round(wageMonth(2200, 40) * 1.03));
  });

  it("24. a missing pathType is treated as a paid program", () => {
    const p = projectPath(program({ pathType: null }), FOUR_KNOWN, NOW);
    expect(mids(p, [1, 2, 3, 4])).toEqual([260714, 260715, 198571, 286786]);
  });

  it("25. a missing durationDays on a program path → all months unknown (the phase can't be placed)", () => {
    const p = projectPath(program({ durationDays: null }), FOUR_KNOWN, NOW);
    for (const m of PROJECTION_MONTHS) expect(month(p, m).mid).toBeNull();
  });
});

describe("projectPath: hidden below 3 known answers", () => {
  it("26. 2 known answers → hidden; after-program months and stops are not shown; program pay still is", () => {
    const p = projectPath(program(), [report("yes"), report("no"), report("unknown")], NOW);
    expect(p.hidden).toBe(true);
    expect(p.hiddenReason).toBe("Fewer than 3 known outcomes");
    expect(mids(p, [1, 2, 3])).toEqual([260714, 260715, 198571]);
    for (const m of [...AFTER_WAGE_MONTHS, 24, 36, 60]) expect(month(p, m)).toEqual({ month: m, low: null, mid: null, high: null });
    expect(p.stops).toEqual([]);
  });

  it("27. unknown answers and too-recent exits don't count as known", () => {
    const recent = new Date(NOW.getTime() - 30 * 24 * 60 * 60 * 1000);
    const p = projectPath(
      program(),
      [report("yes"), report("no"), report("unknown"), report("yes", { exitDate: recent })],
      NOW,
    );
    expect(p.hidden).toBe(true);
  });
});

describe("projectPath: what never counts", () => {
  it("28. pending and rejected reports never change the hire rate or the stops", () => {
    const noise = [
      report("no", { status: "pending" }),
      report("no", { status: "rejected", leftEarlyMonth: 1 }),
      report("yes", { status: "pending", jobEndedMonth: 2 }),
    ];
    const clean = projectPath(program(), FOUR_KNOWN, NOW);
    const noisy = projectPath(program(), [...FOUR_KNOWN, ...noise], NOW);
    expect(noisy.months).toEqual(clean.months);
    expect(noisy.stops).toEqual(clean.stops);
  });

  it("29. pending reports can't lift a path over the 3-known threshold", () => {
    const p = projectPath(
      program(),
      [report("yes"), report("no"), report("yes", { status: "pending" }), report("yes", { status: "pending" })],
      NOW,
    );
    expect(p.hidden).toBe(true);
  });

  it("30. a retired program is hidden with every number unknown and no stops", () => {
    const p = projectPath(program({ status: "retired" }), FOUR_KNOWN, NOW);
    expect(p.hidden).toBe(true);
    expect(p.hiddenReason).toBe("Program is retired");
    for (const m of p.months) expect(m).toEqual({ month: m.month, low: null, mid: null, high: null });
    expect(p.stops).toEqual([]);
  });
});

describe("projectPath: stops (approved reports only)", () => {
  // Program months 1–3. 6 approved reports: 2 left in month 1, 1 finished with no job, 1 hired then lost the job
  // 4 months after leaving, 2 hired and kept it.
  const STOP_REPORTS = [
    report("no", { leftEarlyMonth: 1 }),
    report("no", { leftEarlyMonth: 1 }),
    report("no"),
    report("yes", { jobEndedMonth: 4 }),
    report("yes"),
    report("yes"),
  ];

  it("31. each stop type lands at the right month with X of Y counts", () => {
    const p = projectPath(program(), STOP_REPORTS, NOW);
    expect(p.stops).toEqual([
      { type: "LEFT_EARLY", month: 1, count: 2, outOf: 6, share: 2 / 6 },
      { type: "NO_JOB_YET", month: 6, count: 1, outOf: 6, share: 1 / 6 }, // program end (3) + 3
      { type: "JOB_ENDED", month: 7, count: 1, outOf: 6, share: 1 / 6 }, // program end (3) + 4
    ]);
  });

  it("32. someone who left early isn't also counted as 'no job yet'", () => {
    const p = projectPath(program(), STOP_REPORTS, NOW);
    expect(p.stops.filter((s) => s.type === "NO_JOB_YET").reduce((n, s) => n + s.count, 0)).toBe(1);
  });

  it("33. stops are grouped by type and month, sorted by month then type", () => {
    const p = projectPath(
      program(),
      [...STOP_REPORTS, report("no", { leftEarlyMonth: 2 }), report("yes", { jobEndedMonth: 4 })],
      NOW,
    );
    expect(p.stops.map((s) => [s.type, s.month, s.count])).toEqual([
      ["LEFT_EARLY", 1, 2],
      ["LEFT_EARLY", 2, 1],
      ["NO_JOB_YET", 6, 1],
      ["JOB_ENDED", 7, 2],
    ]);
    expect(p.stops.every((s) => s.outOf === 8)).toBe(true);
  });

  it("33b. a too-recent report (exit under 90 days ago) never changes outOf or any stop count", () => {
    const recent = new Date(NOW.getTime() - 30 * 24 * 60 * 60 * 1000);
    const base = projectPath(program(), STOP_REPORTS, NOW);
    for (const extra of [
      report("no", { exitDate: recent, leftEarlyMonth: 1 }),
      report("no", { exitDate: recent }),
      report("yes", { exitDate: recent, jobEndedMonth: 4 }),
      report("yes", { exitDate: recent }),
    ]) {
      expect(projectPath(program(), [...STOP_REPORTS, extra], NOW).stops).toEqual(base.stops);
    }
  });

  it("33c. stop months below 1 are ignored (no stop at month 0 or earlier); the report still counts in outOf", () => {
    const base = projectPath(program(), STOP_REPORTS, NOW);
    const bad = projectPath(
      program(),
      [...STOP_REPORTS, report("no", { leftEarlyMonth: 0 }), report("yes", { jobEndedMonth: -1 })],
      NOW,
    );
    expect(bad.stops.every((st) => st.month >= 1)).toBe(true);
    // The bad left-early report falls back to "finished, no job yet"; the bad job-ended one adds nothing.
    expect(bad.stops.map((st) => [st.type, st.month, st.count])).toEqual([
      ["LEFT_EARLY", 1, 2],
      ["NO_JOB_YET", 6, 2],
      ["JOB_ENDED", 7, 1],
    ]);
    expect(bad.stops.every((st) => st.outOf === 8)).toBe(true);
    expect(base.stops.every((st) => st.outOf === 6)).toBe(true);
  });

  it("33d. one report, one stop: 'job ended' needs a job (jobWithin90Days yes)", () => {
    const p = projectPath(program(), [report("no", { jobEndedMonth: 2 }), report("yes"), report("yes")], NOW);
    expect(p.stops).toEqual([{ type: "NO_JOB_YET", month: 6, count: 1, outOf: 3, share: 1 / 3 }]);
  });

  it("34. a JOB path places job-ended stops from month 0 (no program phase)", () => {
    const p = projectPath(
      program({ pathType: "JOB", payType: "hourly", payAmountCents: 2000, payPeriod: null, durationDays: null, hoursPerWeek: 40 }),
      [report("yes", { jobEndedMonth: 5 }), report("yes"), report("yes")],
      NOW,
    );
    expect(p.stops).toEqual([{ type: "JOB_ENDED", month: 5, count: 1, outOf: 3, share: 1 / 3 }]);
  });
});

describe("projectPath: effort (thresholds: Light < 20 hrs/week, Medium 20–34, Heavy 35+)", () => {
  it.each([
    [10, "Light"],
    [19, "Light"],
    [20, "Medium"],
    [34, "Medium"],
    [35, "Heavy"],
    [50, "Heavy"],
  ] as const)("35. %i hrs/week → %s", (hours, level) => {
    expect(projectPath(program({ hoursPerWeek: hours }), FOUR_KNOWN, NOW).effort.level).toBe(level);
  });

  it("35b. a program shorter than 7 days uses totalHours as effort hours: 1 day, 8 hours → Light", () => {
    const p = projectPath(
      program({ payType: "total", payAmountCents: 15000, payPeriod: null, durationDays: 1, hoursPerWeek: null, totalHours: 8 }),
      FOUR_KNOWN,
      NOW,
    );
    expect(p.effort).toEqual({ level: "Light", hoursPerWeek: null, weeks: 0.1 });
  });

  it("35c. a 6-day, 40-hour program is Heavy; a 7-day one is scaled to a week as usual", () => {
    const sixDays = projectPath(program({ durationDays: 6, hoursPerWeek: null, totalHours: 40 }), FOUR_KNOWN, NOW);
    expect(sixDays.effort).toEqual({ level: "Heavy", hoursPerWeek: null, weeks: 0.9 });
    const sevenDays = projectPath(program({ durationDays: 7, hoursPerWeek: null, totalHours: 14 }), FOUR_KNOWN, NOW);
    expect(sevenDays.effort).toEqual({ level: "Light", hoursPerWeek: 14, weeks: 1 });
  });

  it("36. weeks come from durationDays (one decimal); unknown hours → level null", () => {
    const p = projectPath(program({ durationDays: 84 }), FOUR_KNOWN, NOW);
    expect(p.effort.weeks).toBe(12);
    const oneDay = projectPath(program({ durationDays: 1 }), FOUR_KNOWN, NOW);
    expect(oneDay.effort.weeks).toBe(0.1);
    const unknown = projectPath(program({ hoursPerWeek: null, totalHours: null }), FOUR_KNOWN, NOW);
    expect(unknown.effort).toEqual({ level: null, hoursPerWeek: null, weeks: 12 });
  });
});

describe("projectPath: always safe numbers", () => {
  const FIXTURES: [string, Partial<ProjectionProgram>, ProjectionReport[]][] = [
    ["weekly stipend", {}, FOUR_KNOWN],
    ["hourly range", { payType: "hourly", payAmountCents: 1800, payMaxAmountCents: 2600, payPeriod: null }, FOUR_KNOWN],
    ["wage range given backwards", { wageAfterLowCents: 2600, wageAfterHighCents: 1800 }, FOUR_KNOWN],
    ["pay range given backwards", { payType: "total", payAmountCents: 500000, payMaxAmountCents: 400000, payPeriod: null }, FOUR_KNOWN],
    ["late first pay", { firstPayAfterDays: 75 }, FOUR_KNOWN],
    ["training", { pathType: "TRAINING" }, FOUR_KNOWN],
    ["job", { pathType: "JOB", payType: "hourly", payAmountCents: 2000, payPeriod: null, durationDays: null, hoursPerWeek: 40 }, []],
    ["all missing", { payType: "not_specified", payAmountCents: null, payPeriod: null, durationDays: null, hoursPerWeek: null, wageAfterLowCents: null, wageAfterHighCents: null, hoursAfterPerWeek: null, yearlyGrowthBps: null, firstPayAfterDays: null }, []],
    ["year-long program", { payPeriod: "month", payAmountCents: 180000, durationDays: 365 }, FOUR_KNOWN],
    ["late pay after a short program", { durationDays: 14, firstPayAfterDays: 45 }, []],
    ["impossible inputs", { yearlyGrowthBps: -15000, payAmountCents: -1, wageAfterLowCents: -5, hoursAfterPerWeek: -40 }, FOUR_KNOWN],
  ];

  it.each(FIXTURES)("37. %s: low ≤ mid ≤ high, integers, no NaN or Infinity", (_label, overrides, reports) => {
    const p = projectPath(program(overrides), reports, NOW);
    for (const m of p.months) {
      for (const v of [m.low, m.mid, m.high]) {
        if (v !== null) {
          expect(Number.isInteger(v), `month ${m.month}`).toBe(true);
          expect(v).toBeGreaterThanOrEqual(0);
        }
      }
      const known = [m.low, m.mid, m.high].filter((v) => v !== null);
      // low, mid and high are either all known or all unknown.
      expect([0, 3]).toContain(known.length);
      if (known.length === 3) {
        expect(m.low!).toBeLessThanOrEqual(m.mid!);
        expect(m.mid!).toBeLessThanOrEqual(m.high!);
      }
    }
  });

  it("37b. impossible inputs are treated as unknown, never negative pay", () => {
    const growth = projectPath(program({ yearlyGrowthBps: -15000 }), FOUR_KNOWN, NOW);
    for (const m of [24, 36, 60]) expect(month(growth, m).mid).toBeNull();
    const negPay = projectPath(program({ payAmountCents: -60000 }), FOUR_KNOWN, NOW);
    expect(mids(negPay, [1, 2, 3])).toEqual([null, null, null]);
    const negHours = projectPath(
      program({ payType: "hourly", payAmountCents: 2000, payPeriod: null, hoursPerWeek: -30 }),
      FOUR_KNOWN,
      NOW,
    );
    expect(negHours.effort.level).toBeNull();
    expect(month(negHours, 1).mid).toBeNull();
    const zeroDays = projectPath(program({ durationDays: 0 }), FOUR_KNOWN, NOW);
    for (const m of PROJECTION_MONTHS) expect(month(zeroDays, m).mid).toBeNull();
    const negWage = projectPath(program({ wageAfterLowCents: -2000, wageAfterHighCents: -2400 }), FOUR_KNOWN, NOW);
    expect(month(negWage, 4).mid).toBeNull();
    const negFirstPay = projectPath(program({ firstPayAfterDays: -10 }), FOUR_KNOWN, NOW);
    expect(month(negFirstPay, 1).mid).toBe(260714);
  });

  it("38. throws for an invalid now (loud, never a silently wrong number)", () => {
    expect(() => projectPath(program(), FOUR_KNOWN, new Date("nope"))).toThrow();
  });
});

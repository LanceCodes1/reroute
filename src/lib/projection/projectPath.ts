import { programOutcomes } from "@/lib/programOutcomes";
import { DAYS_PER_MONTH, programLengthMonths } from "@/lib/projection/programLength";
import {
  HIDDEN_REASON,
  PROJECTION_LABEL,
  PROJECTION_MONTHS,
  type EffortLevel,
  type MonthProjection,
  type PathEffort,
  type PathProjection,
  type PathStop,
  type ProjectionProgram,
  type ProjectionReport,
  type StopType,
} from "@/lib/projection/types";

// DAYS_PER_MONTH and the program-length rule live in programLength.ts (U46: shared with Build my stack).
const WEEKS_PER_MONTH = 365 / 84;
const NINETY_DAYS_MS = 90 * 24 * 60 * 60 * 1000;
const EPSILON = 1e-9; // guards ceil() against float noise (365 days must be exactly 12 months)
const STOP_ORDER: StopType[] = ["LEFT_EARLY", "NO_JOB_YET", "JOB_ENDED"];

type Ends = { low: number; high: number };
type MonthValue = Ends & { mid: number };

// Two optional ends of a range; one given → both use it (no invented spread); given backwards → swapped.
function ends(a: number | null, b: number | null): Ends | null {
  if (a === null && b === null) return null;
  const x = a ?? b!;
  const y = b ?? a!;
  return { low: Math.min(x, y), high: Math.max(x, y) };
}

const midOf = (e: Ends) => (e.low + e.high) / 2;

// Impossible inputs (negative pay, hours or days; a zero-day program; growth that would make pay negative)
// are treated as missing, so they show as unknown instead of producing a wrong or negative number.
function cleanInputs(p: ProjectionProgram): ProjectionProgram {
  const atLeast = (v: number | null, min: number) => (v === null || v < min ? null : v);
  return {
    ...p,
    payAmountCents: atLeast(p.payAmountCents, 0),
    payMaxAmountCents: atLeast(p.payMaxAmountCents, 0),
    durationDays: atLeast(p.durationDays, 1),
    totalHours: atLeast(p.totalHours, 0),
    hoursPerWeek: atLeast(p.hoursPerWeek, 0),
    firstPayAfterDays: atLeast(p.firstPayAfterDays, 0),
    wageAfterLowCents: atLeast(p.wageAfterLowCents, 0),
    wageAfterHighCents: atLeast(p.wageAfterHighCents, 0),
    hoursAfterPerWeek: atLeast(p.hoursAfterPerWeek, 0),
    yearlyGrowthBps: atLeast(p.yearlyGrowthBps, -10000),
  };
}

const isMonth = (v: number | null): v is number => v !== null && Number.isInteger(v) && v >= 1;
const roundOne = (n: number) => Math.round(n * 10) / 10;

// hours/week: given, or derived from total hours over the program's length.
function weeklyHours(p: ProjectionProgram): number | null {
  if (p.hoursPerWeek !== null) return p.hoursPerWeek;
  if (p.totalHours !== null && p.durationDays !== null && p.durationDays > 0) {
    return p.totalHours / (p.durationDays / 7);
  }
  return null;
}

// Pay per day for one amount, in cents. null = unknown; non-cash is 0.
function dailyRate(p: ProjectionProgram, amount: number | null): number | null {
  if (p.payType === "non_cash") return 0;
  if (amount === null) return null;
  switch (p.payType) {
    case "hourly": {
      const hours = weeklyHours(p);
      return hours === null ? null : (amount * hours) / 7;
    }
    case "per_period":
      if (p.payPeriod === "week") return amount / 7;
      if (p.payPeriod === "two_weeks") return amount / 14;
      if (p.payPeriod === "month") return amount / DAYS_PER_MONTH;
      return null;
    case "total":
    case "milestone":
      // Spread evenly over the program's days (real milestone timing isn't known).
      return p.durationDays ? amount / p.durationDays : null;
    default:
      return null; // not_specified
  }
}

function dailyRates(p: ProjectionProgram): Ends | null {
  if (p.payType === "non_cash") return { low: 0, high: 0 };
  const amounts = ends(p.payAmountCents, p.payMaxAmountCents);
  if (!amounts) return null;
  const low = dailyRate(p, amounts.low);
  const high = dailyRate(p, amounts.high);
  return low === null || high === null ? null : { low, high };
}

// Pay earned in each program month 1..P, rounded on the running total so the months add up exactly.
function earnedByMonth(rate: number, days: number, programMonths: number): number[] {
  const earned: number[] = [];
  let before = 0;
  for (let m = 1; m <= programMonths; m++) {
    const cumulative = Math.round(rate * Math.min(m * DAYS_PER_MONTH, days));
    earned.push(cumulative - before);
    before = cumulative;
  }
  return earned;
}

// A late first payment is late, not lost: everything earned up to that month is paid in it.
function payoutByMonth(earned: number[], firstPayMonth: number): (month: number) => number {
  return (month) => {
    if (month < firstPayMonth) return 0;
    if (month === firstPayMonth) return earned.slice(0, month).reduce((s, v) => s + v, 0);
    return earned[month - 1] ?? 0;
  };
}

// Effort cutoffs in hours a week (U44: shared with the key under the chart, so the words always match the code).
export const EFFORT_MEDIUM_FROM = 20;
export const EFFORT_HEAVY_FROM = 35;

export function effortLevel(hours: number | null): EffortLevel | null {
  if (hours === null) return null;
  if (hours < EFFORT_MEDIUM_FROM) return "Light";
  if (hours < EFFORT_HEAVY_FROM) return "Medium";
  return "Heavy";
}

// Light < 20 hrs/week, Medium 20–34, Heavy 35+. Under a week long: the total hours are the effort.
function effortOf(p: ProjectionProgram): PathEffort {
  const weeks = p.durationDays === null ? null : roundOne(p.durationDays / 7);
  if (p.durationDays !== null && p.durationDays < 7 && p.totalHours !== null) {
    return { level: effortLevel(p.totalHours), hoursPerWeek: null, weeks };
  }
  const hours = weeklyHours(p);
  return { level: effortLevel(hours), hoursPerWeek: hours === null ? null : roundOne(hours), weeks };
}

// Where people stopped: approved reports whose exit is 90+ days ago (same maturity rule as programOutcomes).
function stopsOf(reports: ProjectionReport[], programMonths: number | null, now: Date): PathStop[] {
  const counted = reports.filter(
    (r) => r.status === "approved" && now.getTime() - r.exitDate.getTime() >= NINETY_DAYS_MS,
  );
  const groups = new Map<string, { type: StopType; month: number; count: number }>();
  const add = (type: StopType, month: number) => {
    const key = `${type}:${month}`;
    const g = groups.get(key) ?? { type, month, count: 0 };
    g.count++;
    groups.set(key, g);
  };
  for (const r of counted) {
    // A stop month below 1 is impossible and ignored. One report, one stop.
    if (isMonth(r.leftEarlyMonth)) add("LEFT_EARLY", r.leftEarlyMonth);
    // Program end is unknown without a length; only left-early stops can be placed then.
    else if (r.jobWithin90Days === "no" && programMonths !== null) add("NO_JOB_YET", programMonths + 3);
    // "Job ended" needs a job.
    else if (r.jobWithin90Days === "yes" && isMonth(r.jobEndedMonth) && programMonths !== null) {
      add("JOB_ENDED", programMonths + r.jobEndedMonth);
    }
  }
  const outOf = counted.length;
  return [...groups.values()]
    .sort((a, b) => a.month - b.month || STOP_ORDER.indexOf(a.type) - STOP_ORDER.indexOf(b.type))
    .map((g) => ({ ...g, outOf, share: g.count / outOf }));
}

const unknownMonth = (month: number): MonthProjection => ({ month, low: null, mid: null, high: null });

// Integer cents; low ≤ mid ≤ high (mid is clamped by a cent if running-total rounding crossed it).
function toMonth(month: number, v: MonthValue): MonthProjection {
  const low = Math.round(v.low);
  const high = Math.round(v.high);
  const mid = Math.min(Math.max(Math.round(v.mid), low), high);
  return { month, low, mid, high };
}

export function projectPath(input: ProjectionProgram, reports: ProjectionReport[], now: Date): PathProjection {
  if (!(now instanceof Date) || Number.isNaN(now.getTime())) throw new Error("projectPath: now is not a valid Date");
  const program = cleanInputs(input);

  const base = {
    programId: program.id,
    name: program.name,
    effort: effortOf(program),
    verification: program.verificationStatus,
    label: PROJECTION_LABEL,
  };

  // Retired programs never count: every number unknown.
  if (program.status !== "active") {
    return { ...base, months: PROJECTION_MONTHS.map(unknownMonth), stops: [], hidden: true, hiddenReason: HIDDEN_REASON.retired };
  }

  const pathType = program.pathType ?? "PAID_PROGRAM";
  const isJob = pathType === "JOB";
  // Hire rate and the hidden-below-3 rule come from the same code as the outcome evidence.
  const outcome = programOutcomes(reports, now);
  const hidden = outcome.hidden || outcome.knownCount === null || outcome.knownCount === 0;
  const hireRate = hidden ? null : outcome.jobCount! / outcome.knownCount!;

  const length = programLengthMonths(program); // the shared rule (same result as before: a job has no program months)
  const programMonths = length === "job" ? 0 : length;
  const stops = hidden ? [] : stopsOf(reports, programMonths, now);
  const hiddenPart = hidden ? { hidden: true, hiddenReason: HIDDEN_REASON.fewKnown } : { hidden: false };

  // A program path whose length is unknown can't be placed on the timeline.
  if (programMonths === null) {
    return { ...base, months: PROJECTION_MONTHS.map(unknownMonth), stops, ...hiddenPart };
  }

  // Program phase: TRAINING pays $0; a paid program pays its stipend, with a late first payment caught up.
  let programPay: ((month: number) => MonthValue) | null = null;
  if (!isJob) {
    const rates = pathType === "TRAINING" ? { low: 0, high: 0 } : dailyRates(program);
    if (rates) {
      const days = program.durationDays!;
      const firstPayMonth = Math.max(1, Math.ceil((program.firstPayAfterDays ?? 0) / DAYS_PER_MONTH - EPSILON));
      const low = payoutByMonth(earnedByMonth(rates.low, days, programMonths), firstPayMonth);
      const mid = payoutByMonth(earnedByMonth(midOf(rates), days, programMonths), firstPayMonth);
      const high = payoutByMonth(earnedByMonth(rates.high, days, programMonths), firstPayMonth);
      programPay = (m) => ({ low: low(m), mid: mid(m), high: high(m) });
    }
  }

  // After the program (or a job from month 1): monthly pay before growth. Unknown → null.
  let afterPay: Ends | null = null;
  if (isJob) {
    const rates = dailyRates(program); // the job's own pay; no hire rate, not outcome-based
    afterPay = rates && { low: rates.low * DAYS_PER_MONTH, high: rates.high * DAYS_PER_MONTH };
  } else if (hireRate !== null && program.hoursAfterPerWeek !== null) {
    const wage = ends(program.wageAfterLowCents, program.wageAfterHighCents);
    if (wage) {
      const perMonth = program.hoursAfterPerWeek * WEEKS_PER_MONTH * hireRate;
      afterPay = { low: wage.low * perMonth, high: wage.high * perMonth };
    }
  }

  const months = PROJECTION_MONTHS.map((m): MonthProjection => {
    const inProgram = m <= programMonths;
    const owed = programPay ? programPay(m) : null; // includes catch-up that may land after the program ends
    if (inProgram) return owed ? toMonth(m, owed) : unknownMonth(m);

    let after: Ends | null = afterPay;
    if (after && m > 12) {
      // Years 2, 3, 5: grow by the yearly rate per year after Year 1. Missing growth → unknown, not flat.
      if (program.yearlyGrowthBps === null) return unknownMonth(m);
      const factor = (1 + program.yearlyGrowthBps / 10000) ** (m / 12 - 1);
      after = { low: after.low * factor, high: after.high * factor };
    }
    // Late, not lost: owed program pay landing after the program still shows when the wage part is unknown.
    if (!after) return owed && owed.high > 0 ? toMonth(m, owed) : unknownMonth(m);
    const extra = owed ?? { low: 0, mid: 0, high: 0 };
    return toMonth(m, { low: after.low + extra.low, mid: midOf(after) + extra.mid, high: after.high + extra.high });
  });

  return { ...base, months, stops, ...hiddenPart };
}

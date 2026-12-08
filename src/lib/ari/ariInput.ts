import type { Comparison, ComparisonRow } from "@/lib/comparePrograms";
import { formatPacificDate } from "@/lib/formatPacificDate";
import type { OutcomeSummary, VerificationCounts } from "@/lib/programOutcomes";
import type { PathBuilderData } from "@/lib/loadComparison";
import { toLongView, type LongView } from "@/lib/ari/longViewInput";
import { answerNumbers, answerPhrases, type TapAnswers } from "@/lib/ari/tapAnswers";
import type { ProgramDetails } from "@/lib/ari/programDetails";

export interface AriProgram {
  id: string;
  name: string;
  pay: string;
  hidden: boolean;
  outcome: { jobCount: number; knownCount: number; latestExit: string } | null;
  verification: VerificationCounts | null;
  duration: string;
  area: string;
  details: ProgramDetails | null; // U33: requirements, format, what you do, rules (null when not loaded)
}

export interface AriInput {
  programCount: number;
  programs: AriProgram[];
  longView: LongView | null; // null when the projection failed or doesn't match the comparison
  answers: ReturnType<typeof answerPhrases> | null;
  tapAnswers: TapAnswers | null; // raw values, for the template fallback only (never sent to Ari)
  answerNumbers: number[]; // numbers in the picked answers (the hours range only)
}

// "Within 90 days" is the outcome definition, so 90 is always allowed.
export const OUTCOME_WINDOW_DAYS = 90;

function cells<K extends ComparisonRow["key"]>(comparison: Comparison, key: K) {
  const row = comparison.rows.find((r) => r.key === key);
  if (!row) throw new Error(`toAriInput: comparison has no "${key}" row`);
  return row.cells as Extract<ComparisonRow, { key: K }>["cells"];
}

function outcomeFor(o: OutcomeSummary): AriProgram["outcome"] {
  if (o.hidden || o.jobCount === null || o.knownCount === null || !o.latestExitDate) return null;
  return {
    jobCount: o.jobCount,
    knownCount: o.knownCount,
    latestExit: formatPacificDate(o.latestExitDate, "month"),
  };
}

// The only place Ari's input is built: computed facts only, hidden outcomes stay null.
export function toAriInput(
  comparison: Comparison,
  projection: PathBuilderData | null = null,
  answers: TapAnswers | null = null,
  details: Record<string, ProgramDetails> | null = null,
): AriInput {
  const pay = cells(comparison, "pay");
  const outcome = cells(comparison, "outcome");
  const verification = cells(comparison, "verification");
  const duration = cells(comparison, "duration");
  const area = cells(comparison, "area");

  // The long view must cover exactly the compared programs, in the same order; otherwise it's left out.
  const ids = comparison.programs.map((p) => p.id);
  const sameIds = projection !== null && projection.paths.map((p) => p.programId).join() === ids.join();

  return {
    longView: sameIds ? toLongView(projection) : null,
    answers: answers ? answerPhrases(answers) : null,
    tapAnswers: answers,
    answerNumbers: answers ? answerNumbers(answers) : [],
    programCount: comparison.programs.length,
    programs: comparison.programs.map((p, i) => {
      const hidden = outcome[i].hidden;
      return {
        id: p.id,
        name: p.name,
        pay: pay[i],
        hidden,
        outcome: outcomeFor(outcome[i]),
        verification: hidden ? null : verification[i],
        duration: duration[i],
        area: area[i],
        details: details?.[p.id] ?? null,
      };
    }),
  };
}

// Digits in text, commas stripped, decimals kept: "$6,000" → 6000, "$22.50" → 22.5.
export function numbersIn(text: string): number[] {
  return (text.match(/\d[\d,]*(?:\.\d+)?/g) ?? []).map((m) => Number(m.replace(/,/g, "")));
}

// Every number Ari may write: the input's facts, the 90-day window, and the program count.
export function allowedNumbers(input: AriInput): Set<number> {
  const allowed = new Set<number>([OUTCOME_WINDOW_DAYS, input.programCount]);
  for (const p of input.programs) {
    const texts = [p.name, p.pay, p.duration, p.area];
    if (p.outcome) {
      allowed.add(p.outcome.jobCount);
      allowed.add(p.outcome.knownCount);
      texts.push(p.outcome.latestExit);
    }
    if (p.verification) {
      allowed.add(p.verification.selfReported);
      allowed.add(p.verification.navigatorVerified);
      allowed.add(p.verification.orgConfirmed);
    }
    for (const t of texts) numbersIn(t).forEach((n) => allowed.add(n));
  }
  // Long view: amounts, stop counts, $0-month counts and effort. Month labels go to allowedMonths instead.
  if (input.longView) {
    allowed.add(12); // "12 months" is Year 1
    for (const p of input.longView.paths) {
      for (const t of [p.today, p.year1Total, p.year5, p.effort]) numbersIn(t ?? "").forEach((n) => allowed.add(n));
      for (const s of p.stops) {
        allowed.add(s.count);
        allowed.add(s.outOf);
      }
      // A count of 0 adds nothing: otherwise "$0" would pass for paths that never pay $0.
      if (p.zeroPayMonths !== null && p.zeroPayMonths > 0) allowed.add(p.zeroPayMonths);
    }
    for (const line of input.longView.summary) numbersIn(line).forEach((n) => allowed.add(n));
  }
  input.answerNumbers.forEach((n) => allowed.add(n));
  return allowed;
}

// Numbers written right after a dollar sign: "$3,802/month" → 3802, "$22–$28" → 22, 28.
export function dollarsIn(text: string): number[] {
  return [...text.matchAll(/\$\s?(\d[\d,]*(?:\.\d+)?)/g)].map((m) => Number(m[1].replace(/,/g, "")));
}

// Dollar amounts Ari may write: every number in a pay line, and the long view's amounts. Counts never qualify,
// so "$0" passes only when a path really has a $0 month.
export function allowedDollars(input: AriInput): Set<number> {
  const dollars = new Set<number>();
  for (const p of input.programs) numbersIn(p.pay).forEach((n) => dollars.add(n));
  for (const p of input.longView?.paths ?? []) {
    for (const t of [p.today, p.year1Total, p.year5]) dollarsIn(t ?? "").forEach((n) => dollars.add(n));
  }
  for (const line of input.longView?.summary ?? []) dollarsIn(line).forEach((n) => dollars.add(n));
  return dollars;
}

// Real "X of Y" pairs: each shown outcome (job count of known count) and each stop (count of total).
export function allowedPairs(input: AriInput): Set<string> {
  const pairs = new Set<string>();
  for (const p of input.programs) if (p.outcome) pairs.add(`${p.outcome.jobCount}/${p.outcome.knownCount}`);
  for (const p of input.longView?.paths ?? []) for (const s of p.stops) pairs.add(`${s.count}/${s.outOf}`);
  return pairs;
}

// Each path's own dollar amounts: its pay line and its long-view amounts.
export function pathDollars(input: AriInput): Map<string, Set<number>> {
  const byPath = new Map<string, Set<number>>();
  for (const p of input.programs) {
    const own = new Set<number>(numbersIn(p.pay));
    const lv = input.longView?.paths.find((x) => x.id === p.id);
    for (const t of [lv?.today, lv?.year1Total, lv?.year5]) dollarsIn(t ?? "").forEach((n) => own.add(n));
    byPath.set(p.id, own);
  }
  return byPath;
}

// Amounts printed in the summary row; fine anywhere in Ari's summary and trade-off.
export function summaryDollars(input: AriInput): Set<number> {
  return new Set((input.longView?.summary ?? []).flatMap(dollarsIn));
}

// Months Ari may name as "Month N": stop months and first paid months from the long view.
export function allowedMonths(input: AriInput): Set<number> {
  const months = new Set<number>();
  for (const p of input.longView?.paths ?? []) {
    for (const s of p.stops) months.add(s.month);
    const m = p.firstPaidMonth?.match(/^Month (\d+)$/);
    if (m) months.add(Number(m[1]));
  }
  return months;
}

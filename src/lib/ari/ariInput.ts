import type { Comparison, ComparisonRow } from "@/lib/comparePrograms";
import { formatPacificDate } from "@/lib/formatPacificDate";
import type { OutcomeSummary, VerificationCounts } from "@/lib/programOutcomes";

export interface AriProgram {
  id: string;
  name: string;
  pay: string;
  hidden: boolean;
  outcome: { jobCount: number; knownCount: number; latestExit: string } | null;
  verification: VerificationCounts | null;
  duration: string;
  area: string;
}

export interface AriInput {
  programCount: number;
  programs: AriProgram[];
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
export function toAriInput(comparison: Comparison): AriInput {
  const pay = cells(comparison, "pay");
  const outcome = cells(comparison, "outcome");
  const verification = cells(comparison, "verification");
  const duration = cells(comparison, "duration");
  const area = cells(comparison, "area");

  return {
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
  return allowed;
}

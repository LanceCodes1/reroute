import { OUTCOME_WINDOW_DAYS, type AriInput, type AriProgram } from "@/lib/ari/ariInput";

export const NOT_ENOUGH_REPORTS = "Not enough reports yet";

// Code owns the count (U33): the same words the cards use; a program below 3 known answers never shows one.
export function outcomeLine(p: Pick<AriProgram, "outcome">): string {
  return p.outcome
    ? `${p.outcome.jobCount} of ${p.outcome.knownCount} got a job within ${OUTCOME_WINDOW_DAYS} days of leaving`
    : NOT_ENOUGH_REPORTS;
}

// One line per program id, in comparison order.
export function outcomeLines(input: AriInput): Record<string, string> {
  return Object.fromEntries(input.programs.map((p) => [p.id, outcomeLine(p)]));
}

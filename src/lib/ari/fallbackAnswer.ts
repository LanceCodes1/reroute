import type { Comparison } from "@/lib/comparePrograms";
import type { AriAnswer } from "@/lib/ari/checkAriAnswer";
import { OUTCOME_WINDOW_DAYS, toAriInput } from "@/lib/ari/ariInput";

const QUESTIONS = [
  "What does a typical week look like, and when does the first payment arrive?",
  "What help do you give with finding a job after the program ends?",
  "Are there any requirements or costs to get in?",
];

// "A and B" or "A, B, and C".
function joinNames(names: string[]): string {
  if (names.length <= 2) return names.join(" and ");
  return `${names.slice(0, -1).join(", ")}, and ${names[names.length - 1]}`;
}

// "backup" = Ari failed; "quick" = signed out or over the daily limit (Ari wasn't asked).
export type FallbackKind = "backup" | "quick";

// Templates only, no AI: the backup restates the computed facts and never picks.
export function fallbackAnswer(comparison: Comparison, kind: FallbackKind = "backup"): AriAnswer {
  const input = toAriInput(comparison);
  const names = joinNames(input.programs.map((p) => p.name));
  return {
    summary:
      kind === "quick"
        ? `This is a plain readout of the numbers above for ${names}. Nothing here is a pick.`
        : `This is a plain readout of the numbers above for ${names}. Ari is unavailable right now, so nothing here is a pick.`,
    programs: input.programs.map((p) => ({
      id: p.id,
      takeaway: p.outcome
        ? `${p.name}: ${p.pay}; ${p.outcome.jobCount} of ${p.outcome.knownCount} got a job within ${OUTCOME_WINDOW_DAYS} days of leaving.`
        : `${p.name}: ${p.pay}; Not enough reports yet.`,
    })),
    questions: [...QUESTIONS],
  };
}

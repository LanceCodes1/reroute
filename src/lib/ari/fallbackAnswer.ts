import type { AriAnswer } from "@/lib/ari/checkAriAnswer";
import { OUTCOME_WINDOW_DAYS, type AriInput, type AriProgram } from "@/lib/ari/ariInput";
import type { LongViewPath } from "@/lib/ari/longViewInput";

const QUESTIONS = [
  "What does a typical week look like, and when does the first payment arrive?",
  "What help do you give with finding a job after the program ends?",
  "Are there any requirements or costs to get in?",
];

const NO_STOPS = "Not enough info on where people stopped.";
const NO_LONG_VIEW = "The long view isn't available right now, so compare the pay and where it led above.";

// "A and B" or "A, B, and C".
function joinNames(names: string[]): string {
  if (names.length <= 2) return names.join(" and ");
  return `${names.slice(0, -1).join(", ")}, and ${names[names.length - 1]}`;
}

// "backup" = Ari failed; "quick" = signed out or over the daily limit (Ari wasn't asked).
export type FallbackKind = "backup" | "quick";

const info = (v: string | null) => v ?? "not enough info";

function payAndOutcome(p: AriProgram): string {
  return p.outcome
    ? `${p.name}: ${p.pay}; ${p.outcome.jobCount} of ${p.outcome.knownCount} got a job within ${OUTCOME_WINDOW_DAYS} days of leaving.`
    : `${p.name}: ${p.pay}; Not enough reports yet.`;
}

function pathLines(p: AriProgram, lv: LongViewPath | undefined): AriAnswer["paths"][number] {
  if (!lv) return { id: p.id, longView: payAndOutcome(p), stops: NO_STOPS, effort: `Length: ${p.duration}.` };
  const hired = lv.ifHired ? " (if hired)" : "";
  return {
    id: p.id,
    longView: `${payAndOutcome(p)} Today: ${info(lv.today)} · Over Year 1: ${info(lv.year1Total)} · At Year 5: ${info(lv.year5)}${hired}.`,
    stops: lv.hidden ? "Not enough reports yet." : lv.stops.length ? `${lv.stops.map((s) => s.text).join("; ")}.` : "No stops reported.",
    effort: `Effort${hired}: ${lv.effort}.`,
  };
}

// Answer-aware lines use the summary row's exact wording ("Most today: CashOut Crew, $3,802/month"); never a pick.
function tradeoffLine(input: AriInput): string {
  if (!input.longView) return NO_LONG_VIEW;
  const [today, , year5] = input.longView.summary;
  const a = input.tapAnswers;
  const lines: string[] = [];
  if (a && (a.money === "this_month" || a.zeroPay === "no")) {
    const why = a.money === "this_month" ? "You said you need money coming in this month" : "You said you could not go months without pay";
    lines.push(`${why} — ${today}.`);
  }
  if (a && (a.money === "can_wait" || a.zeroPay === "yes")) {
    const why = a.money === "can_wait" ? "You said money can wait a bit" : "You said you could go a few months without pay";
    lines.push(`${why} — ${year5}.`);
  }
  return lines.length > 0 ? lines.join(" ") : `${input.longView.summary.join("; ")}.`;
}

// Templates only, no AI: the backup restates the computed facts and never picks.
export function fallbackAnswer(input: AriInput, kind: FallbackKind = "backup"): AriAnswer {
  const names = joinNames(input.programs.map((p) => p.name));
  return {
    summary:
      kind === "quick"
        ? `This is a plain readout of the numbers above for ${names}. Nothing here is a pick.`
        : `This is a plain readout of the numbers above for ${names}. Ari is unavailable right now, so nothing here is a pick.`,
    paths: input.programs.map((p) => pathLines(p, input.longView?.paths.find((x) => x.id === p.id))),
    tradeoff: tradeoffLine(input),
    questions: [...QUESTIONS],
  };
}

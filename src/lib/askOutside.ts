import type { AriInput, AriProgram } from "@/lib/ari/ariInput";
import type { LongViewPath } from "@/lib/ari/longViewInput";

// C5 "Ask another AI": a question the visitor copies into Claude or ChatGPT. Built on the server from the same
// computed facts Ari gets (pay in its own units, outcomes as X of Y, length, area, the long view). Never ids, tap
// answers or anything personal; no percent, no rank.
export const ASK_OUTSIDE_CAP = 4000;
export const OUTSIDE_LABEL = "Sample data, not real opportunities.";
export const OUTSIDE_ASK = "Explain the differences in plain words. Don't pick one for me. Say when quick cash might fit.";
const INTRO = "I'm comparing these paid learn-and-earn programs. Here are the facts:";
const SHORTENED = "(Shortened to fit.)";

function outcomeLine(p: AriProgram): string {
  if (p.hidden || !p.outcome) return "- Where it led: Not enough reports yet";
  return `- Where it led: ${p.outcome.jobCount} of ${p.outcome.knownCount} got a job within 90 days of leaving`;
}

function projectionLine(lv: LongViewPath | undefined): string | null {
  if (!lv) return null;
  const v = (s: string | null) => s ?? "not enough info";
  const head = lv.ifHired ? "- Projected earnings if hired" : "- Projected earnings";
  return `${head} (projection from sample data, not a promise): today ${v(lv.today)}; over Year 1 ${v(lv.year1Total)}; at Year 5 ${v(lv.year5)}`;
}

function programBlock(p: AriProgram, lv: LongViewPath | undefined): string[] {
  const lines = [p.name, `- Pay: ${p.pay}`, outcomeLine(p), `- Length: ${p.duration}`, `- Area: ${p.area}`];
  const projection = projectionLine(lv);
  if (projection) lines.push(projection);
  return lines;
}

export function buildOutsideQuestion(input: AriInput): string {
  const facts: string[] = [];
  for (const p of input.programs) {
    if (facts.length > 0) facts.push("");
    facts.push(...programBlock(p, input.longView?.paths.find((x) => x.id === p.id)));
  }
  const assemble = (lines: string[], cut: boolean) =>
    [OUTSIDE_LABEL, "", INTRO, "", ...lines, ...(cut ? ["", SHORTENED] : []), "", OUTSIDE_ASK].join("\n");

  // Over the cap: drop whole lines from the end of the facts (never mid-line), keeping the label and the ask.
  let kept = facts;
  let text = assemble(kept, false);
  while (text.length > ASK_OUTSIDE_CAP && kept.length > 0) {
    kept = kept.slice(0, -1);
    text = assemble(kept, true);
  }
  return text;
}

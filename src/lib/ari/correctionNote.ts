import { sentenceOverrun, shapeProblem, type AriRejectReason } from "@/lib/ari/checkAriAnswer";
import type { AriInput } from "@/lib/ari/ariInput";

// U31: the note sent with Ari's one retry. Fixed text per rule, plus at most a field name, a path name from the
// server's input and two counts. It never quotes the rejected answer.
const NOTES: Record<Exclude<AriRejectReason, "too_many_sentences">, string> = {
  invalid_json: "Your last reply was not valid JSON. Reply with the JSON object only.",
  bad_shape: "Your last reply did not have the required fields. Fill summary, paths, tradeoff and questions as described.",
  program_ids: "Your paths did not match the programs. Give one path per program id, in the same order as the comparison.",
  empty_text: "One of your fields was empty. Write every field.",
  unknown_number: "You wrote a number that is not in the input. Use only numbers copied exactly from the input.",
  unknown_pair: 'You wrote an "X of Y" that is not in the input. Copy each X of Y exactly as written, with its own path.',
  misplaced_amount:
    "A dollar amount or months-at-$0 count was attached to the wrong program. Keep each one with its own path, copied exactly.",
  banned_word:
    'You used a word that is not allowed. Never recommend, rank, score or pick a path, and never write "best", "better", "worse", "percent" or "%".',
  hidden_outcome:
    'You gave an outcome for a path whose outcomes are hidden. For that path, say there are not enough reports yet and give no "X of Y".',
  says_fits:
    'You said a path "fits", which chooses for them. Never say a path "fits"; say what it gives and what it costs, and leave the choice to them.',
};

const TOO_LONG_GENERAL = "One of your fields had too many sentences. Keep each field within its sentence limit.";
const LINE_LABEL: Record<string, string> = { longView: "long view", stops: "stops line", effort: "effort line" };

export function correctionNote(reason: AriRejectReason, raw: string, input: AriInput): string {
  if (reason === "bad_shape") return shapeNote(raw);
  if (reason !== "too_many_sentences") return NOTES[reason];
  // sentenceOverrun gives only "field: n > max" (e.g. "paths[1].effort: 2 > 1"), never text.
  const m = sentenceOverrun(raw)?.match(/^(summary|tradeoff|paths\[(\d+)\]\.(longView|stops|effort)): (\d+) > (\d+)$/);
  if (!m) return TOO_LONG_GENERAL;
  const [, field, index, line, n, max] = m;
  let label = field;
  if (index !== undefined) {
    const name = input.programs[Number(index)]?.name;
    if (!name) return TOO_LONG_GENERAL;
    label = `${LINE_LABEL[line]} for ${name}`;
  }
  return `Your ${label} had ${n} sentences; the limit is ${max}.`;
}

// U34: the structured-output schema can't limit the question count, and a path with an unknown id is never
// filled with its server lines; say which, with counts only. Anything else keeps the general note.
function shapeNote(raw: string): string {
  const problem = shapeProblem(raw);
  const count = problem?.match(/^questions: (\d+) [<>] \d+$/);
  if (count) return `Your last reply had ${count[1]} question${count[1] === "1" ? "" : "s"}; write 2 or 3.`;
  if (problem && /^paths\[\d+\]: missing /.test(problem)) return NOTES.program_ids;
  return NOTES.bad_shape;
}

import type { Comparison } from "@/lib/comparePrograms";
import { allowedNumbers, numbersIn, toAriInput } from "@/lib/ari/ariInput";

export interface AriAnswer {
  summary: string;
  programs: { id: string; takeaway: string }[];
  questions: string[];
}

export type AriRejectReason =
  | "invalid_json"
  | "bad_shape"
  | "program_ids"
  | "empty_text"
  | "too_many_sentences"
  | "unknown_number"
  | "banned_word"
  | "hidden_outcome";

export type AriCheck = { ok: true; answer: AriAnswer } | { ok: false; reason: AriRejectReason };

const MAX_SUMMARY_SENTENCES = 2;
const MAX_TAKEAWAY_SENTENCES = 1;
const MIN_QUESTIONS = 2;
const MAX_QUESTIONS = 3;

const NUMBER_WORDS: Record<string, number> = {
  zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
  eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17,
  eighteen: 18, nineteen: 19, twenty: 20,
};
const NUMBER_WORD_RE = new RegExp(`\\b(${Object.keys(NUMBER_WORDS).join("|")})\\b`, "gi");
const NUMBER_TOKEN = `(?:\\d[\\d,]*|${Object.keys(NUMBER_WORDS).join("|")})`;
// "8 of 10" or "eight of ten": an outcome-style count.
const X_OF_Y_RE = new RegExp(`\\b${NUMBER_TOKEN}\\s+of\\s+${NUMBER_TOKEN}\\b`, "i");

// Ari explains; it never picks, ranks, or scores, and never shows a percentage.
const BANNED: RegExp[] = [
  /\bbest\b/i,
  /\brecommend\w*/i,
  /\bshould\s+choose\b/i,
  /\bscor(?:e|es|ed|ing)\b/i,
  /\brank\w*/i,
  /\bpercent\w*/i,
  /%/,
];

function isPlainObject(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

function hasExactKeys(obj: Record<string, unknown>, keys: string[]): boolean {
  const actual = Object.keys(obj);
  return actual.length === keys.length && keys.every((k) => k in obj);
}

function isAnswerShape(v: unknown): v is AriAnswer {
  if (!isPlainObject(v) || !hasExactKeys(v, ["summary", "programs", "questions"])) return false;
  if (typeof v.summary !== "string") return false;
  if (!Array.isArray(v.programs)) return false;
  const programsOk = v.programs.every(
    (p) => isPlainObject(p) && hasExactKeys(p, ["id", "takeaway"]) && typeof p.id === "string" && typeof p.takeaway === "string",
  );
  if (!programsOk) return false;
  return (
    Array.isArray(v.questions) &&
    v.questions.length >= MIN_QUESTIONS &&
    v.questions.length <= MAX_QUESTIONS &&
    v.questions.every((q) => typeof q === "string")
  );
}

// A sentence ends at . ! or ? followed by whitespace or the end, so "$22.50" stays one sentence.
function sentences(text: string): string[] {
  return text
    .trim()
    .split(/(?<=[.!?])\s+/)
    .filter((s) => s.trim() !== "");
}

// Every number in the text, digits and words; "one" and the program count as a word are always fine.
function hasUnknownNumber(text: string, allowed: Set<number>, programCount: number): boolean {
  if (numbersIn(text).some((n) => !allowed.has(n))) return true;
  for (const match of text.matchAll(NUMBER_WORD_RE)) {
    const n = NUMBER_WORDS[match[1].toLowerCase()];
    if (n === 1 || n === programCount) continue;
    if (!allowed.has(n)) return true;
  }
  return false;
}

// Code owns the facts: reject anything Ari writes that isn't backed by the comparison.
export function checkAriAnswer(raw: string, comparison: Comparison): AriCheck {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { ok: false, reason: "invalid_json" };
  }
  if (!isAnswerShape(parsed)) return { ok: false, reason: "bad_shape" };
  const answer = parsed;

  const input = toAriInput(comparison);
  const expectedIds = input.programs.map((p) => p.id);
  const ids = answer.programs.map((p) => p.id);
  if (ids.length !== expectedIds.length || ids.some((id, i) => id !== expectedIds[i])) {
    return { ok: false, reason: "program_ids" };
  }

  const takeaways = answer.programs.map((p) => p.takeaway);
  const texts = [answer.summary, ...takeaways, ...answer.questions];
  if (texts.some((t) => t.trim() === "")) return { ok: false, reason: "empty_text" };

  if (
    sentences(answer.summary).length > MAX_SUMMARY_SENTENCES ||
    takeaways.some((t) => sentences(t).length > MAX_TAKEAWAY_SENTENCES)
  ) {
    return { ok: false, reason: "too_many_sentences" };
  }

  const allowed = allowedNumbers(input);
  if (texts.some((t) => hasUnknownNumber(t, allowed, input.programCount))) {
    return { ok: false, reason: "unknown_number" };
  }

  if (texts.some((t) => BANNED.some((re) => re.test(t)))) return { ok: false, reason: "banned_word" };

  // Hidden evidence stays hidden: no "N of M" tied to a hidden program, even with borrowed numbers.
  const hidden = input.programs.filter((p) => p.hidden);
  for (const p of hidden) {
    const takeaway = answer.programs[expectedIds.indexOf(p.id)].takeaway;
    const name = p.name.toLowerCase();
    const leaksInSummary = sentences(answer.summary).some((s) => s.toLowerCase().includes(name) && X_OF_Y_RE.test(s));
    if (X_OF_Y_RE.test(takeaway) || leaksInSummary) return { ok: false, reason: "hidden_outcome" };
  }

  return { ok: true, answer };
}

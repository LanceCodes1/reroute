import { allowedDollars, allowedMonths, allowedNumbers, dollarsIn, numbersIn, type AriInput } from "@/lib/ari/ariInput";

export interface AriPathAnswer {
  id: string;
  longView: string; // today → over Year 1 → Year 5 (≤2 sentences)
  stops: string; // where people tended to stop (1 sentence)
  effort: string; // hours, length, level (1 sentence)
}

export interface AriAnswer {
  summary: string; // ≤2 sentences
  paths: AriPathAnswer[];
  tradeoff: string; // what fits the answers and the trade-off, never a pick (≤2 sentences)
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
const MAX_LONG_VIEW_SENTENCES = 2;
const MAX_TRADEOFF_SENTENCES = 2;
const MAX_LINE_SENTENCES = 1; // stops, effort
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
  /\bbetter\b/i,
  /\bworse\b/i,
  /\bgo\s+with\b/i,
  /\b(?:i|we)(?:'d|\s+would)?\s+(?:pick|choose)\b/i,
  /\bpick\s+(?:this|that|it|one)\b/i,
  /\bthe\s+right\s+one\b/i,
  /\byou\s+should\s+(?:choose|pick|go)\b/i,
];

function isPlainObject(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

function hasExactKeys(obj: Record<string, unknown>, keys: string[]): boolean {
  const actual = Object.keys(obj);
  return actual.length === keys.length && keys.every((k) => k in obj);
}

const PATH_KEYS = ["id", "longView", "stops", "effort"] as const;

function isAnswerShape(v: unknown): v is AriAnswer {
  if (!isPlainObject(v) || !hasExactKeys(v, ["summary", "paths", "tradeoff", "questions"])) return false;
  if (typeof v.summary !== "string" || typeof v.tradeoff !== "string") return false;
  if (!Array.isArray(v.paths)) return false;
  const pathsOk = v.paths.every(
    (p) => isPlainObject(p) && hasExactKeys(p, [...PATH_KEYS]) && PATH_KEYS.every((k) => typeof p[k] === "string"),
  );
  if (!pathsOk) return false;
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

// "Year 1/2/3/5" are chart labels, and "Month N" is fine for months in the data; both are removed
// before the number check so a bare number still has to come from the facts.
function withoutTimeLabels(text: string, months: Set<number>): string {
  return text
    .replace(/\bYear\s+[1235]\b/gi, "Year")
    .replace(/\bMonth\s+(\d+)\b/gi, (whole, n: string) => (months.has(Number(n)) ? "Month" : whole));
}

// Every number in the text, digits and words; "one" and the program count as a word are always fine.
function hasUnknownNumber(
  raw: string,
  allowed: Set<number>,
  programCount: number,
  months: Set<number>,
  dollars: Set<number>,
): boolean {
  const text = withoutTimeLabels(raw, months);
  if (numbersIn(text).some((n) => !allowed.has(n))) return true;
  if (dollarsIn(text).some((n) => !dollars.has(n))) return true; // a count is never a dollar amount
  for (const match of text.matchAll(NUMBER_WORD_RE)) {
    const n = NUMBER_WORDS[match[1].toLowerCase()];
    if (n === 1 || n === programCount) continue;
    if (!allowed.has(n)) return true;
  }
  return false;
}

// Code owns the facts: reject anything Ari writes that isn't backed by the server's input.
export function checkAriAnswer(raw: string, input: AriInput): AriCheck {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { ok: false, reason: "invalid_json" };
  }
  if (!isAnswerShape(parsed)) return { ok: false, reason: "bad_shape" };
  const answer = parsed;

  const expectedIds = input.programs.map((p) => p.id);
  const ids = answer.paths.map((p) => p.id);
  if (ids.length !== expectedIds.length || ids.some((id, i) => id !== expectedIds[i])) {
    return { ok: false, reason: "program_ids" };
  }

  const pathTexts = answer.paths.flatMap((p) => [p.longView, p.stops, p.effort]);
  const texts = [answer.summary, ...pathTexts, answer.tradeoff, ...answer.questions];
  if (texts.some((t) => t.trim() === "")) return { ok: false, reason: "empty_text" };

  const over = (t: string, max: number) => sentences(t).length > max;
  if (
    over(answer.summary, MAX_SUMMARY_SENTENCES) ||
    over(answer.tradeoff, MAX_TRADEOFF_SENTENCES) ||
    answer.paths.some(
      (p) => over(p.longView, MAX_LONG_VIEW_SENTENCES) || over(p.stops, MAX_LINE_SENTENCES) || over(p.effort, MAX_LINE_SENTENCES),
    )
  ) {
    return { ok: false, reason: "too_many_sentences" };
  }

  const allowed = allowedNumbers(input);
  const months = allowedMonths(input);
  const dollars = allowedDollars(input);
  if (texts.some((t) => hasUnknownNumber(t, allowed, input.programCount, months, dollars))) {
    return { ok: false, reason: "unknown_number" };
  }

  if (texts.some((t) => BANNED.some((re) => re.test(t)))) return { ok: false, reason: "banned_word" };

  // Hidden evidence stays hidden: no "N of M" tied to a hidden program, even with borrowed numbers.
  const hidden = input.programs.filter((p) => p.hidden);
  const shared = [...sentences(answer.summary), ...sentences(answer.tradeoff)];
  for (const p of hidden) {
    const own = answer.paths[expectedIds.indexOf(p.id)];
    const name = p.name.toLowerCase();
    const leaksInShared = shared.some((s) => s.toLowerCase().includes(name) && X_OF_Y_RE.test(s));
    if ([own.longView, own.stops, own.effort].some((t) => X_OF_Y_RE.test(t)) || leaksInShared) {
      return { ok: false, reason: "hidden_outcome" };
    }
  }

  return { ok: true, answer };
}

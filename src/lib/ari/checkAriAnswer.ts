import {
  allowedDollars,
  allowedMonths,
  allowedNumbers,
  allowedPairs,
  dollarsIn,
  numbersIn,
  pathDollars,
  summaryDollars,
  type AriInput,
} from "@/lib/ari/ariInput";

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
  | "unknown_pair"
  | "misplaced_amount"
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
  eighteen: 18, nineteen: 19, twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70,
  eighty: 80, ninety: 90,
};
const SCALE_WORDS: Record<string, number> = { hundred: 100, thousand: 1000, million: 1_000_000 };
const WORD = `(?:${[...Object.keys(NUMBER_WORDS), ...Object.keys(SCALE_WORDS)].join("|")})`;
// A run of number words: "forty thousand", "twenty-three", "three thousand eight hundred and two".
const NUMBER_RUN_RE = new RegExp(`\\b${WORD}(?:(?:\\s+and\\s+|[\\s-]+)${WORD})*\\b`, "gi");
const NUMBER_TOKEN = `(?:\\d[\\d,]*|${WORD}(?:-${WORD})?)`;
// "8 of 10" or "eight of ten": an outcome-style count.
const X_OF_Y_RE = new RegExp(`\\b${NUMBER_TOKEN}\\s+of\\s+${NUMBER_TOKEN}\\b`, "i");
const X_OF_Y_ALL_RE = new RegExp(`\\b(${NUMBER_TOKEN})\\s+of\\s+(${NUMBER_TOKEN})\\b`, "gi");

// "$0" for a path that never pays $0 (guard change, Lance OK Dec 5): only "N months at $0" with N equal to a named
// path's months-at-$0 count, or "no $0 months" when that count is 0.
const ZERO_MONTHS_RE = new RegExp(`\\b(${NUMBER_TOKEN})\\s+months?\\s+at\\s+\\$0\\b`, "gi");
const NO_ZERO_MONTHS_RE = /\bno\s+\$0\s+months?\b/gi;

// Value of a run of number words ("forty thousand" → 40000); digits are read as digits.
function wordsValue(run: string): number {
  if (/^\d/.test(run)) return Number(run.replace(/,/g, ""));
  let total = 0;
  let current = 0;
  for (const w of run.toLowerCase().split(/\s+and\s+|[\s-]+/)) {
    if (w in NUMBER_WORDS) current += NUMBER_WORDS[w];
    else if (w === "hundred") current = (current || 1) * 100;
    else if (w in SCALE_WORDS) {
      total += (current || 1) * SCALE_WORDS[w];
      current = 0;
    }
  }
  return total + current;
}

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
  /\bclear\s+winner\b/i,
  /\bon\s+top\b/i,
  /\bi(?:'d|\s+would)\s+suggest\b/i,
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
  for (const match of text.matchAll(NUMBER_RUN_RE)) {
    const run = match[0];
    const n = wordsValue(run);
    const single = !/[\s-]/.test(run.trim());
    if (single && (n === 1 || n === programCount)) continue; // "one", "three paths"
    if (!allowed.has(n)) return true;
  }
  return false;
}

// Removes the two allowed "$0" phrases when a named path's count matches; null when a phrase's count matches none.
function settleZeroPhrases(text: string, counts: number[]): string | null {
  let mismatch = false;
  const settled = text
    .replace(ZERO_MONTHS_RE, (whole, n: string) => (counts.includes(wordsValue(n)) ? " " : ((mismatch = true), whole)))
    .replace(NO_ZERO_MONTHS_RE, (whole) => (counts.includes(0) ? " " : ((mismatch = true), whole)));
  return mismatch ? null : settled;
}

// Every "X of Y" must be a real pair from the input, not two allowed numbers put together.
function hasUnknownPair(text: string, pairs: Set<string>): boolean {
  for (const m of text.matchAll(X_OF_Y_ALL_RE)) {
    if (!pairs.has(`${wordsValue(m[1])}/${wordsValue(m[2])}`)) return true;
  }
  return false;
}

// Names a sentence can use for a path: the full name, or its first two words when the name is longer and
// no other path shares them ("Peer Support").
function pathNames(input: AriInput): Map<string, string[]> {
  const short = (name: string) => name.toLowerCase().split(/\s+/).slice(0, 2).join(" ");
  const counts = new Map<string, number>();
  for (const p of input.programs) counts.set(short(p.name), (counts.get(short(p.name)) ?? 0) + 1);
  return new Map(
    input.programs.map((p) => {
      const names = [p.name.toLowerCase()];
      if (p.name.split(/\s+/).length > 2 && counts.get(short(p.name)) === 1) names.push(short(p.name));
      return [p.id, names];
    }),
  );
}

// Dollar amounts stay with their path: in a path's lines, only its own; in shared sentences, a named path's or the summary row's.
function hasMisplacedAmount(answer: AriAnswer, input: AriInput): boolean {
  const own = pathDollars(input);
  for (const p of answer.paths) {
    const mine = own.get(p.id) ?? new Set<number>();
    if ([p.longView, p.stops, p.effort].some((t) => dollarsIn(t).some((n) => !mine.has(n)))) return true;
  }
  const names = pathNames(input);
  const summaryRow = summaryDollars(input);
  for (const sentence of [...sentences(answer.summary), ...sentences(answer.tradeoff)]) {
    const lower = sentence.toLowerCase();
    const ok = new Set(summaryRow);
    for (const [id, aliases] of names) if (aliases.some((a) => lower.includes(a))) own.get(id)?.forEach((n) => ok.add(n));
    if (dollarsIn(sentence).some((n) => !ok.has(n))) return true;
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

  // Settle the "$0" phrases against each named path's months-at-$0 count before any number check.
  const names = pathNames(input);
  const zeroCount = new Map((input.longView?.paths ?? []).map((p) => [p.id, p.zeroPayMonths]));
  const countsFor = (ids: string[]) => ids.map((id) => zeroCount.get(id)).filter((n): n is number => typeof n === "number");
  const namedIn = (sentence: string) => {
    const lower = sentence.toLowerCase();
    return [...names].filter(([, aliases]) => aliases.some((a) => lower.includes(a))).map(([id]) => id);
  };
  let zeroMismatch = false;
  const settle = (text: string, counts: number[]) => {
    const out = settleZeroPhrases(text, counts);
    if (out === null) zeroMismatch = true;
    return out ?? text;
  };
  const settleShared = (text: string) => sentences(text).map((sn) => settle(sn, countsFor(namedIn(sn)))).join(" ");
  const cleaned: AriAnswer = {
    summary: settleShared(answer.summary),
    paths: answer.paths.map((p) => ({
      id: p.id,
      longView: settle(p.longView, countsFor([p.id])),
      stops: settle(p.stops, countsFor([p.id])),
      effort: settle(p.effort, countsFor([p.id])),
    })),
    tradeoff: settleShared(answer.tradeoff),
    questions: answer.questions,
  };
  const cleanTexts = [cleaned.summary, ...cleaned.paths.flatMap((p) => [p.longView, p.stops, p.effort]), cleaned.tradeoff, ...cleaned.questions];

  const allowed = allowedNumbers(input);
  const months = allowedMonths(input);
  const dollars = allowedDollars(input);
  if (cleanTexts.some((t) => hasUnknownNumber(t, allowed, input.programCount, months, dollars))) {
    return { ok: false, reason: "unknown_number" };
  }

  const pairs = allowedPairs(input);
  if (cleanTexts.some((t) => hasUnknownPair(t, pairs))) return { ok: false, reason: "unknown_pair" };

  if (zeroMismatch || hasMisplacedAmount(cleaned, input)) return { ok: false, reason: "misplaced_amount" };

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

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
  longView: string; // today → over Year 1 → Year 5 (≤3 sentences (U33c; the prompt asks for one, two at most))
  stops: string; // where people tended to stop (1 sentence)
  effort: string; // hours, length, level (1 sentence)
}

export interface AriAnswer {
  summary: string; // ≤3 sentences (U34; the prompt still asks for 2)
  paths: AriPathAnswer[];
  tradeoff: string; // what fits the answers and the trade-off, never a pick (≤3 sentences, U28)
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
  | "hidden_outcome"
  | "says_fits";

export type AriCheck = { ok: true; answer: AriAnswer } | { ok: false; reason: AriRejectReason };

const MAX_SUMMARY_SENTENCES = 3; // U34 (Dec 7, Lance approved): production backup began with "summary: 3 > 2"
const MAX_LONG_VIEW_SENTENCES = 3; // U33c (Dec 7, Lance approved): the prompt still asks for one, two at most
const MAX_TRADEOFF_SENTENCES = 3; // U28 (Dec 6, Lance approved): production fallbacks were all "tradeoff: 3 > 2"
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
// An outcome-style count: "8 of 10", "eight of ten", "8 out of 10", "8 of the 10", "8/10", and (U27) "8 out of the 10",
// "8 of those 10", "8 out of these 10".
const PAIR_RE = new RegExp(
  `\\b(${NUMBER_TOKEN})(?:\\s+out\\s+of\\s+(?:(?:the|those|these)\\s+)?|\\s+of\\s+(?:(?:the|those|these)\\s+)?|\\s*\\/\\s*)(${NUMBER_TOKEN})\\b(\\s+(?:paths|programs)\\b)?`,
  "gi",
);
// Main's exact pair pattern, kept as a second scan: matches don't overlap, so the wider pattern could swallow a number
// ("6 of those 7 of 10") and hide a pair main reads ("7 of 10"). Scanning with both means U27 can only add pairs.
const LEGACY_PAIR_RE = new RegExp(
  `\\b(${NUMBER_TOKEN})(?:\\s+out\\s+of\\s+|\\s+of\\s+(?:the\\s+)?|\\s*\\/\\s*)(${NUMBER_TOKEN})\\b(\\s+(?:paths|programs)\\b)?`,
  "gi",
);
// Ratio wording works like a percentage: "1 in 3", "one in every three".
const RATIO_RE = new RegExp(`\\b${NUMBER_TOKEN}\\s+in\\s+(?:every\\s+)?${NUMBER_TOKEN}\\b`, "i");

// "$0" for a path that never pays $0 (guard change, Lance OK Dec 5): only "N months at $0" with N equal to a named
// path's months-at-$0 count, or "no $0 months" when that count is 0.
// Round 4 (H1): a count phrase can't start right after a digit, ".", "," or "$" ("2.6 unpaid months", "$6 unpaid months"),
// so cutting the phrase out can't hide the rest of that number from the number check.
const NOT_INSIDE_A_NUMBER = "(?<![\\d.,$])";
// Round 6: "$0" counts only when it stands alone ("$0." or "$0," at a sentence or clause end is fine), never as the
// start of "$0.90" or "$0,90".
const STANDALONE_ZERO = "\\$0(?![.,]?\\d)";
const ZERO_MONTHS_RE = new RegExp(`${NOT_INSIDE_A_NUMBER}\\b(${NUMBER_TOKEN})\\s+months?\\s+at\\s+${STANDALONE_ZERO}`, "gi");
const NO_ZERO_MONTHS_RE = new RegExp(`\\bno\\s+${STANDALONE_ZERO}\\s+months?\\b`, "gi");
// U28 review (M1): the same count in other wording ("6 months without pay", "six months with no pay", "6 unpaid months",
// "6 months unpaid") must equal the described path's months-at-$0 count too.
// Round 3 (L-a): also "without a paycheck", "with zero pay", "of unpaid training", "before the first paycheck", and
// "no pay for 6 months".
const ZERO_MONTHS_WORDED_RE = new RegExp(
  `${NOT_INSIDE_A_NUMBER}\\b(${NUMBER_TOKEN})\\s+(?:unpaid\\s+months?|months?\\s+(?:unpaid|of\\s+unpaid|without\\s+(?:a\\s+|any\\s+)?pay(?:check)?|with\\s+(?:no|zero)\\s+pay(?:check)?|of\\s+no\\s+pay))\\b`,
  "gi",
);
// Round 4 (L1): "N months before the first paycheck" describes the first paid month, so N must be that month minus 1.
const BEFORE_FIRST_PAY_RE = new RegExp(
  `${NOT_INSIDE_A_NUMBER}\\b(${NUMBER_TOKEN})\\s+months?\\s+before\\s+(?:the\\s+|a\\s+)?first\\s+pay(?:check)?\\b`,
  "gi",
);
const ZERO_MONTHS_AFTER_RE = new RegExp(`\\bno\\s+pay(?:check)?\\s+for\\s+(${NUMBER_TOKEN})\\s+months?\\b`, "gi");
// "pays from Month 1" (and "pays $X/month, from Month 1", "first pay in Month 1"): only for a path whose first paid month is Month 1.
const PAYS_FROM_MONTH_ONE_RE = /\b(?:pays?|paying|paid|paycheck)\b[^.;]*?\b(?:from|in|at|starting)\s+Month\s+1\b/gi;
// A sentence splits into clauses here, to find which path a phrase describes.
const CLAUSE_BREAK_RE = /[,;]|\b(?:while|but|whereas|unlike)\b/gi;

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
  /\byou\s+should\s+take\b/i,
  /\bhalf\b/i,
  /\b(?:a|one|two)\s+(?:thirds?|quarters?)\b/i,
  RATIO_RE,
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

// A short list of period abbreviations that don't end a sentence when the next word is lowercase or a digit.
const ABBREVIATION_END_RE = /\b(?:a\.m|p\.m|e\.g|i\.e|hrs|approx|vs)\.$/i;

// Rejoins pieces that sentences() cut after a period abbreviation when the next piece starts with `continues`.
function joinAbbreviations(text: string, continues: RegExp): string[] {
  const out: string[] = [];
  for (const piece of sentences(text)) {
    const last = out.length - 1;
    if (last >= 0 && ABBREVIATION_END_RE.test(out[last]) && continues.test(piece)) out[last] = `${out[last]} ${piece}`;
    else out.push(piece);
  }
  return out;
}

// Sentence count for the LENGTH LIMITS: an abbreviation continues the sentence only before a lowercase word
// ("10 p.m. to 6 a.m." is 1; "6 p.m. 2 of 11 left early." is 2).
export function countSentences(text: string): number {
  return joinAbbreviations(text, /^[a-z]/).length;
}

// The HIDDEN-OUTCOME check's own sentences. Pieces only get bigger than sentences(), so this check only gets stricter
// (amount placement keeps sentences(); bigger pieces would loosen it).
// - "e.g.", "i.e.", "vs." never end a sentence (a program name after them is always capitalised).
// - Other period abbreviations (a longer list than the length counter's) continue it unless a capital follows,
//   so "in the p.m. 8 of 10 got a job" and "6 wks. and 8 of 10" stay with the program named before them.
const HIDDEN_ALWAYS_JOIN_RE = /\b(?:e\.g|i\.e|vs)\.$/i;
const HIDDEN_JOIN_UNLESS_CAPITAL_RE = /\b(?:a\.m|p\.m|hrs?|approx|wks?|mos?|mins?|etc|inc|prog|u\.s)\.$/i;
function hiddenCheckSentences(text: string): string[] {
  const out: string[] = [];
  for (const piece of sentences(text)) {
    const last = out.length - 1;
    const prev = last >= 0 ? out[last] : "";
    const join = last >= 0 && (HIDDEN_ALWAYS_JOIN_RE.test(prev) || (HIDDEN_JOIN_UNLESS_CAPITAL_RE.test(prev) && !/^[A-Z]/.test(piece)));
    if (join) out[last] = `${prev} ${piece}`;
    else out.push(piece);
  }
  return out;
}

// Fix 4: names for the hidden check match after normalising (lowercase; hyphens, periods and other punctuation become
// spaces; spaces collapse). Matching is by substring, like the old raw check, so it catches everything that did, plus
// the spelling variants: stricter only.
const normalisedForNames = (text: string) => ` ${text.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim()} `;

// Every name the hidden check matches for a program: the full name, the name without a trailing
// Fellowship/Program/Training/Academy/Apprenticeship, and its first two words when the name is longer and no other
// program shares them ("Next Level").
function hiddenCheckNames(input: AriInput): Map<string, string[]> {
  const words = (name: string) => normalisedForNames(name).trim().split(" ");
  const firstTwo = (name: string) => words(name).slice(0, 2).join(" ");
  const counts = new Map<string, number>();
  for (const p of input.programs) counts.set(firstTwo(p.name), (counts.get(firstTwo(p.name)) ?? 0) + 1);
  return new Map(
    input.programs.map((p) => {
      const full = words(p.name).join(" ");
      const short = full.replace(/(?: (?:fellowship|program|training|academy|apprenticeship))+$/, "");
      // Main's raw lowercase names too, so a name with no a-z/0-9 (which normalises to nothing) still matches.
      const rawFull = p.name.toLowerCase();
      const rawShort = rawFull.replace(/(?:\s+(?:fellowship|program|training|academy|apprenticeship))+$/, "");
      const names = new Set([full, short, rawFull, rawShort].filter(Boolean));
      if (words(p.name).length > 2 && counts.get(firstTwo(p.name)) === 1) names.add(firstTwo(p.name));
      return [p.id, [...names]];
    }),
  );
}
const namesAny = (text: string, aliases: string[]) => {
  const n = normalisedForNames(text);
  const raw = text.toLowerCase();
  return aliases.some((a) => n.includes(a) || raw.includes(a));
};

// Which field ran over its sentence limit, as "field: count > max". Never includes the text (logs only).
// U34: why a reply isn't a usable answer, as a field name and counts only (never answer text or key names).
// Non-null exactly when the JSON parses but isAnswerShape rejects it.
export function shapeProblem(raw: string): string | null {
  let v: unknown;
  try {
    v = JSON.parse(raw);
  } catch {
    return null;
  }
  if (isAnswerShape(v)) return null;
  if (!isPlainObject(v)) return "not_object";
  const top = ["summary", "paths", "tradeoff", "questions"];
  const missing = top.filter((k) => !(k in v)).sort();
  if (missing.length) return `missing: ${missing.join(", ")}`;
  const extra = Object.keys(v).filter((k) => !top.includes(k)).length;
  if (extra) return `extra keys: ${extra}`;
  for (const k of ["summary", "tradeoff"]) if (typeof v[k] !== "string") return `type: ${k}`;
  if (!Array.isArray(v.paths)) return "type: paths";
  for (const [i, p] of v.paths.entries()) {
    if (!isPlainObject(p)) return `paths[${i}]: not_object`;
    const gone = PATH_KEYS.filter((k) => !(k in p)).sort();
    // A path the server couldn't match to a program never gets its stops and effort lines (withServerLines).
    if (gone.length) return `paths[${i}]: missing ${gone.join(", ")}`;
    const more = Object.keys(p).filter((k) => !(PATH_KEYS as readonly string[]).includes(k)).length;
    if (more) return `paths[${i}]: extra keys ${more}`;
    const wrong = PATH_KEYS.find((k) => typeof p[k] !== "string");
    if (wrong) return `paths[${i}]: type ${wrong}`;
  }
  if (!Array.isArray(v.questions)) return "type: questions";
  const n = v.questions.length;
  if (n < MIN_QUESTIONS) return `questions: ${n} < ${MIN_QUESTIONS}`;
  if (n > MAX_QUESTIONS) return `questions: ${n} > ${MAX_QUESTIONS}`;
  return "type: questions";
}

export function sentenceOverrun(raw: string): string | null {
  let v: unknown;
  try {
    v = JSON.parse(raw);
  } catch {
    return null;
  }
  if (typeof v !== "object" || v === null) return null;
  const a = v as Partial<AriAnswer>;
  if (typeof a.summary !== "string" || typeof a.tradeoff !== "string" || !Array.isArray(a.paths)) return null;
  // Same order as the guard: summary, tradeoff, then each path's lines.
  const fields: [string, unknown, number][] = [
    ["summary", a.summary, MAX_SUMMARY_SENTENCES],
    ["tradeoff", a.tradeoff, MAX_TRADEOFF_SENTENCES],
  ];
  a.paths.forEach((p, i) => {
    fields.push([`paths[${i}].longView`, p?.longView, MAX_LONG_VIEW_SENTENCES]);
    fields.push([`paths[${i}].stops`, p?.stops, MAX_LINE_SENTENCES]);
    fields.push([`paths[${i}].effort`, p?.effort, MAX_LINE_SENTENCES]);
  });
  for (const [name, text, max] of fields) {
    if (typeof text !== "string") continue;
    const n = countSentences(text);
    if (n > max) return `${name}: ${n} > ${max}`;
  }
  return null;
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

// Outcome-style pairs in a text. "one of the three paths" counts paths, not people, so it is skipped.
function pairsIn(text: string, programCount: number): [number, number][] {
  const out: [number, number][] = [];
  for (const re of [PAIR_RE, LEGACY_PAIR_RE]) {
    for (const m of text.matchAll(re)) {
      const x = wordsValue(m[1]);
      const y = wordsValue(m[2]);
      if (m[3] && y === programCount) continue;
      out.push([x, y]);
    }
  }
  return out;
}

// Where each counted pair starts (same skip rule as pairsIn).
function pairPositions(text: string, programCount: number): number[] {
  const out: number[] = [];
  for (const re of [PAIR_RE, LEGACY_PAIR_RE]) {
    for (const m of text.matchAll(re)) {
      if (m[3] && wordsValue(m[2]) === programCount) continue;
      out.push(m.index!);
    }
  }
  return out;
}

// The clause (split like describedIn) that contains position `at`.
function clauseAt(sentence: string, at: number): string {
  let start = 0;
  let end = sentence.length;
  for (const b of sentence.matchAll(CLAUSE_BREAK_RE)) {
    if (b.index! < at) start = b.index! + b[0].length;
    else {
      end = b.index!;
      break;
    }
  }
  return sentence.slice(start, end);
}

// Every pair must be a real one from the input, not two allowed numbers put together.
function hasUnknownPair(text: string, pairs: Set<string>, programCount: number): boolean {
  return pairsIn(text, programCount).some(([x, y]) => !pairs.has(`${x}/${y}`));
}

type PathFacts = { zero: Map<string, number | null>; firstPaid: Map<string, string | null> };
// Which paths a phrase is about: a path's own line → that path; in a shared sentence → see describedIn.
type Resolver = (at: number, kind: "described") => string[];

// Round 3 (H-a): the whole number a count phrase uses. A phrase match can start partway into a run of number words
// ("forty six months" matches at "six"); the full run's value is what a reader sees (46), so that is what must fit.
function wholeNumberAt(text: string, start: number, token: string): number {
  for (const r of text.matchAll(NUMBER_RUN_RE)) {
    if (r.index! <= start && r.index! + r[0].length >= start + token.length) return wordsValue(r[0]);
  }
  return wordsValue(token);
}

// Checks the "$0" and "pays from Month 1" phrases against the path they describe. Returns the text with only the
// verified "$0" removed (numbers are never removed), or null if a phrase doesn't fit its path.
function settlePathPhrases(text: string, resolve: Resolver, facts: PathFacts): string | null {
  const fits = (ids: string[], ok: (id: string) => boolean) => ids.length > 0 && ids.every(ok);
  for (const m of text.matchAll(ZERO_MONTHS_RE)) {
    const n = wholeNumberAt(text, m.index!, m[1]);
    if (!fits(resolve(m.index!, "described"), (id) => facts.zero.get(id) === n)) return null;
  }
  for (const m of text.matchAll(ZERO_MONTHS_WORDED_RE)) {
    const n = wholeNumberAt(text, m.index!, m[1]);
    if (!fits(resolve(m.index!, "described"), (id) => facts.zero.get(id) === n)) return null;
  }
  for (const m of text.matchAll(BEFORE_FIRST_PAY_RE)) {
    const n = wholeNumberAt(text, m.index!, m[1]);
    const firstMonth = (id: string) => Number(/^Month (\d+)$/.exec(facts.firstPaid.get(id) ?? "")?.[1] ?? NaN);
    if (!fits(resolve(m.index!, "described"), (id) => firstMonth(id) - 1 === n)) return null;
  }
  for (const m of text.matchAll(ZERO_MONTHS_AFTER_RE)) {
    const at = m.index! + m[0].indexOf(m[1], m[0].toLowerCase().indexOf(" for ") + 5);
    const n = wholeNumberAt(text, at, m[1]);
    if (!fits(resolve(m.index!, "described"), (id) => facts.zero.get(id) === n)) return null;
  }
  for (const m of text.matchAll(NO_ZERO_MONTHS_RE)) {
    if (!fits(resolve(m.index!, "described"), (id) => facts.zero.get(id) === 0)) return null;
  }
  for (const m of text.matchAll(PAYS_FROM_MONTH_ONE_RE)) {
    if (!fits(resolve(m.index! + m[0].length - 1, "described"), (id) => facts.firstPaid.get(id) === "Month 1")) return null;
  }
  // Round 5 (structural fix): never cut a number out. Only the "$0" inside a verified "N months at $0" or "no $0 months"
  // phrase is removed (so the dollar check doesn't trip on it); every number stays in the text and must be in the input.
  return text
    .replace(ZERO_MONTHS_RE, (phrase) => phrase.replace(new RegExp(STANDALONE_ZERO), " "))
    .replace(NO_ZERO_MONTHS_RE, (phrase) => phrase.replace(new RegExp(STANDALONE_ZERO), " "));
}

// In a shared sentence: the paths named in the phrase's clause; else the nearest path named before it ("it");
// else every path named in the sentence.
function describedIn(sentence: string, names: Map<string, string[]>): Resolver {
  const lower = sentence.toLowerCase();
  const mentions: { at: number; id: string }[] = [];
  for (const [id, aliases] of names) {
    for (const a of aliases) for (let i = lower.indexOf(a); i !== -1; i = lower.indexOf(a, i + 1)) mentions.push({ at: i, id });
  }
  mentions.sort((x, y) => x.at - y.at);
  const unique = (ids: string[]) => [...new Set(ids)];
  return (at) => {
    let start = 0;
    let end = sentence.length;
    for (const b of sentence.matchAll(CLAUSE_BREAK_RE)) {
      if (b.index! < at) start = b.index! + b[0].length;
      else {
        end = b.index!;
        break;
      }
    }
    const inClause = unique(mentions.filter((m) => m.at >= start && m.at < end).map((m) => m.id));
    if (inClause.length > 0) return inClause;
    const before = mentions.filter((m) => m.at < at);
    if (before.length > 0) return [before[before.length - 1].id];
    return unique(mentions.map((m) => m.id));
  };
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
// Returns the first field where that happens ("paths[0].longView", "tradeoff", "questions[1]"), or null. Dec 9: the
// field is only for the log; the decision (any misplaced amount → reject) is the same as before.
function misplacedAmountField(answer: AriAnswer, input: AriInput): string | null {
  const own = pathDollars(input);
  for (const [i, p] of answer.paths.entries()) {
    const mine = own.get(p.id) ?? new Set<number>();
    for (const key of ["longView", "stops", "effort"] as const) {
      if (dollarsIn(p[key]).some((n) => !mine.has(n))) return `paths[${i}].${key}`;
    }
  }
  const names = pathNames(input);
  const summaryRow = summaryDollars(input);
  // Questions that name a path are shared sentences too (U28 review M2, round 3 option (a)); unnamed ones as on main.
  const named = (q: string) => [...names.values()].some((al) => al.some((a) => q.toLowerCase().includes(a)));
  const shared: [string, string][] = [
    ["summary", answer.summary],
    ["tradeoff", answer.tradeoff],
    ...answer.questions.flatMap((q, i): [string, string][] => (named(q) ? [[`questions[${i}]`, q]] : [])),
  ];
  for (const [field, text] of shared) {
    for (const sentence of sentences(text)) {
      const lower = sentence.toLowerCase();
      const ok = new Set(summaryRow);
      for (const [id, aliases] of names) if (aliases.some((a) => lower.includes(a))) own.get(id)?.forEach((n) => ok.add(n));
      if (dollarsIn(sentence).some((n) => !ok.has(n))) return field;
    }
  }
  return null;
}

// Code owns the facts: reject anything Ari writes that isn't backed by the server's input.
// PR #58: a draft whose only problem is length, at most 2 sentences over in any field, passing every other
// check in full. askAri keeps it in case the retry fails. The strict check is unchanged.
const LONG_DRAFT_SLACK = 2;
export function safeLongDraft(raw: string, input: AriInput): AriAnswer | null {
  const strict = checkAriAnswer(raw, input);
  if (strict.ok || strict.reason !== "too_many_sentences") return null;
  const loose = checkAriAnswer(raw, input, LONG_DRAFT_SLACK);
  return loose.ok ? loose.answer : null;
}

// For the log only (Dec 9, Lance): where a misplaced_amount was found and which kind, never any text:
// "tradeoff: amount" (a dollar amount on the wrong path) or "paths[0].longView: timing" (a "$0" / "pays from Month 1"
// phrase that doesn't fit its path). Null when the draft isn't rejected for misplaced_amount.
export function misplacedDetail(raw: string, input: AriInput): string | null {
  const found: CheckDetail = {};
  const r = checkAriAnswer(raw, input, 0, found);
  return !r.ok && r.reason === "misplaced_amount" ? found.misplaced ?? null : null;
}
type CheckDetail = { misplaced?: string };

// For the log only (Dec 9): a too-long draft may also fail another check, which the strict check never reaches because
// it stops at the length. Returns that other reason (any length allowed), or null if length is the only problem.
export function otherProblem(raw: string, input: AriInput): string | null {
  const any = checkAriAnswer(raw, input, Number.POSITIVE_INFINITY);
  return any.ok ? null : any.reason;
}

// `sentenceSlack` is only for safeLongDraft and otherProblem; every caller that decides what to show uses the default 0.
export function checkAriAnswer(raw: string, input: AriInput, sentenceSlack = 0, found?: CheckDetail): AriCheck {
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

  // Hidden evidence stays hidden (checked before the length limits, so a leak is always reported as a leak):
  // no pair ("N of M", "N out of (the) M", "N of those M", "N/M") tied to a hidden program, even with borrowed numbers.
  const hasPair = (t: string) => pairsIn(t, input.programCount).length > 0;
  const hidden = input.programs.filter((p) => p.hidden);
  if (hidden.length > 0) {
    const allNames = hiddenCheckNames(input);
    const hiddenAliases = hidden.flatMap((p) => allNames.get(p.id) ?? []);
    const anyAliases = [...allNames.values()].flat();
    // The hidden program's own lines: any pair at all.
    for (const p of hidden) {
      const own = answer.paths[expectedIds.indexOf(p.id)];
      if ([own.longView, own.stops, own.effort].some(hasPair)) return { ok: false, reason: "hidden_outcome" };
    }
    // Summary and tradeoff: a sentence naming a hidden program with a pair; or (fix 3) a sentence with a pair that
    // names no program at all, right after a sentence naming a hidden program.
    for (const field of [answer.summary, answer.tradeoff]) {
      // U28 review (H1): an unnamed pair takes the MOST RECENT earlier sentence that names a program (not just the one
      // right before), so a filler sentence can't separate a hidden name from its outcome.
      let lastNamed: string | null = null;
      for (const sentence of hiddenCheckSentences(field)) {
        if (hasPair(sentence)) {
          if (namesAny(sentence, hiddenAliases)) return { ok: false, reason: "hidden_outcome" };
          if (!namesAny(sentence, anyAliases) && lastNamed !== null && namesAny(lastNamed, hiddenAliases)) {
            return { ok: false, reason: "hidden_outcome" };
          }
        }
        if (namesAny(sentence, anyAliases)) lastNamed = sentence;
      }
    }
    // Fix 1: a visible program's own lines: a pair in a clause that names a hidden program.
    for (const p of answer.paths) {
      if (hidden.some((h) => h.id === p.id)) continue;
      for (const line of [p.longView, p.stops, p.effort]) {
        for (const sentence of hiddenCheckSentences(line)) {
          if (pairPositions(sentence, input.programCount).some((at) => namesAny(clauseAt(sentence, at), hiddenAliases))) {
            return { ok: false, reason: "hidden_outcome" };
          }
        }
      }
    }
  }

  const over = (t: string, max: number) => countSentences(t) > max + sentenceSlack;
  if (
    over(answer.summary, MAX_SUMMARY_SENTENCES) ||
    over(answer.tradeoff, MAX_TRADEOFF_SENTENCES) ||
    answer.paths.some(
      (p) => over(p.longView, MAX_LONG_VIEW_SENTENCES) || over(p.stops, MAX_LINE_SENTENCES) || over(p.effort, MAX_LINE_SENTENCES),
    )
  ) {
    return { ok: false, reason: "too_many_sentences" };
  }

  // Settle the "$0" and "pays from Month 1" phrases against the path each describes, before any number check.
  const names = pathNames(input);
  const lvPaths = input.longView?.paths ?? [];
  const facts: PathFacts = {
    zero: new Map(lvPaths.map((p) => [p.id, p.zeroPayMonths])),
    firstPaid: new Map(lvPaths.map((p) => [p.id, p.firstPaidMonth])),
  };
  let phraseMismatch = false;
  let mismatchField: string | null = null; // the first field with a mismatch, for the log only
  const settle = (text: string, resolve: Resolver, field: string) => {
    const out = settlePathPhrases(text, resolve, facts);
    if (out === null) {
      phraseMismatch = true;
      mismatchField ??= field;
    }
    return out ?? text;
  };
  const settleShared = (text: string, field: string) => sentences(text).map((sn) => settle(sn, describedIn(sn, names), field)).join(" ");
  const namesAPath = (text: string) => [...names.values()].some((aliases) => aliases.some((a) => text.toLowerCase().includes(a)));
  const cleaned: AriAnswer = {
    summary: settleShared(answer.summary, "summary"),
    paths: answer.paths.map((p, i) => {
      const own: Resolver = () => [p.id];
      return {
        id: p.id,
        longView: settle(p.longView, own, `paths[${i}].longView`),
        stops: settle(p.stops, own, `paths[${i}].stops`),
        effort: settle(p.effort, own, `paths[${i}].effort`),
      };
    }),
    tradeoff: settleShared(answer.tradeoff, "tradeoff"),
    // U28 review (M2), round 3 option (a): only a question that NAMES a path gets the per-path "$0" / "pays from
    // Month 1" check; a question naming none is handled exactly as on main.
    questions: answer.questions.map((q, i) => (namesAPath(q) ? settleShared(q, `questions[${i}]`) : q)),
  };
  const cleanTexts = [cleaned.summary, ...cleaned.paths.flatMap((p) => [p.longView, p.stops, p.effort]), cleaned.tradeoff, ...cleaned.questions];

  // A "$0" or "pays from Month 1" phrase that doesn't fit the path it describes.
  if (phraseMismatch) {
    if (found) found.misplaced = `${mismatchField}: timing`;
    return { ok: false, reason: "misplaced_amount" };
  }

  const allowed = allowedNumbers(input);
  const months = allowedMonths(input);
  const dollars = allowedDollars(input);
  if (cleanTexts.some((t) => hasUnknownNumber(t, allowed, input.programCount, months, dollars))) {
    return { ok: false, reason: "unknown_number" };
  }

  const pairs = allowedPairs(input);
  // Round 3 (H-b): also check the text before any phrase was cut out; cutting can hide a pair ("7 of 6 months at $0"),
  // never create one.
  if ([...cleanTexts, ...texts].some((t) => hasUnknownPair(t, pairs, input.programCount))) return { ok: false, reason: "unknown_pair" };

  const amountField = misplacedAmountField(cleaned, input);
  if (amountField !== null) {
    if (found) found.misplaced = `${amountField}: amount`;
    return { ok: false, reason: "misplaced_amount" };
  }

  if (texts.some((t) => BANNED.some((re) => re.test(t)))) return { ok: false, reason: "banned_word" };

  // U33 (stricter only): saying a path "fits" them is choosing; "doesn't fit" and "may not fit" stay allowed.
  if (texts.some((t) => /\bfits\b/i.test(t))) return { ok: false, reason: "says_fits" };

  return { ok: true, answer };
}

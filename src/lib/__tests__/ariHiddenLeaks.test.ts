import { describe, it, expect } from "vitest";
import { checkAriAnswer, countSentences, type AriAnswer } from "@/lib/ari/checkAriAnswer";
import { toAriInput, type AriInput } from "@/lib/ari/ariInput";
import { HIDDEN_PAIR_IDS, TRIO_IDS, seedComparison } from "./ariFixtures";

// U27: close the hidden-outcome leaks main already allowed (found by the U15 probe). Stricter only.
// In HIDDEN_PAIR_IDS, Next Level Tech Fellowship is hidden; Gold Coast Solar Fellowship is visible with 8 of 10.
// In TRIO_IDS: CashOut Crew 2 of 11, Gold Coast Solar Fellowship 8 of 10, Big Rig Academy 6 of 7 (none hidden).
const hiddenPair = toAriInput(seedComparison(HIDDEN_PAIR_IDS));
const trio = toAriInput(seedComparison(TRIO_IDS));
const NLT = "prog-next-level-tech";
const GOLD = "prog-gold-coast-solar";

type Field = "summary" | "tradeoff" | `${string}.longView` | `${string}.stops` | `${string}.effort`;

// A neutral answer for `input`, with one field replaced by `text`.
function answerWith(input: AriInput, field: Field, text: string): string {
  const a: AriAnswer = {
    summary: "Here is how they line up.",
    paths: input.programs.map((p) => ({ id: p.id, longView: `${p.name} is one option.`, stops: "See the chart.", effort: "Ask about hours." })),
    tradeoff: "Each one trades cash now against where it led.",
    questions: ["When does pay start?", "What help comes after?"],
  };
  if (field === "summary" || field === "tradeoff") a[field] = text;
  else {
    const [id, key] = field.split(".") as [string, "longView" | "stops" | "effort"];
    a.paths.find((p) => p.id === id)![key] = text;
  }
  return JSON.stringify(a);
}
const HIDDEN = { ok: false, reason: "hidden_outcome" };

describe("fix 1: a hidden program's name inside a visible program's own lines", () => {
  it.each([
    [`${GOLD}.longView`, "Next Level Tech saw 8 of 10."],
    [`${GOLD}.longView`, "Unlike Gold Coast, Next Level Tech had 8 of 10."],
    [`${GOLD}.stops`, "8 of 10 here vs. Next Level Tech."],
  ] as [Field, string][])("1. %s %j → hidden_outcome", (field, text) => {
    expect(checkAriAnswer(answerWith(hiddenPair, field, text), hiddenPair)).toEqual(HIDDEN);
  });

  it("2. guard: the visible program's own pair in a clause that doesn't name the hidden program still passes", () => {
    const text = "8 of 10 got a job, while Next Level Tech doesn't have enough reports yet.";
    expect(checkAriAnswer(answerWith(hiddenPair, `${GOLD}.longView`, text), hiddenPair).ok).toBe(true);
  });
});

describe("fix 2: 'out of the / those / these' and 'of those / these' are pairs", () => {
  it.each(["8 out of the 10 got a job.", "8 of those 10 got a job.", "Eight out of those ten got a job.", "8 of these 10 got a job."])(
    "3. hidden program's own line %j → hidden_outcome",
    (text) => {
      expect(checkAriAnswer(answerWith(hiddenPair, `${NLT}.longView`, text), hiddenPair)).toEqual(HIDDEN);
    },
  );

  it("4. a made-up 'out of the' pair built from real numbers → unknown_pair", () => {
    expect(checkAriAnswer(answerWith(trio, "summary", "2 out of the 10 got a job."), trio)).toEqual({ ok: false, reason: "unknown_pair" });
  });

  it("5. guard: a real pair in the new wording passes; 'N of those M paths' still counts paths, not people", () => {
    expect(checkAriAnswer(answerWith(trio, `${GOLD}.longView`, "8 out of the 10 got a job."), trio).ok).toBe(true);
    expect(checkAriAnswer(answerWith(trio, "summary", "Look at 2 of those 3 paths."), trio).ok).toBe(true);
  });
});

describe("fix 3: an outcome in the next sentence, naming no program, carries the program from the sentence before", () => {
  it.each([
    ["summary", "Next Level Tech runs evenings. 8 of 10 got a job."],
    ["summary", "Next Level Tech runs until 6 p.m. Its 8 of 10 reported a job."],
    ["summary", "Next Level Tech starts in the a.m. There, 8 of 10 got a job."],
    ["tradeoff", "Next Level Tech runs evenings. 8 of 10 got a job."],
  ] as [Field, string][])("6. %s %j → hidden_outcome", (field, text) => {
    expect(checkAriAnswer(answerWith(hiddenPair, field, text), hiddenPair)).toEqual(HIDDEN);
  });

  it("7. guard: the second sentence names its program, or the pair comes first → passes", () => {
    const named = "Next Level Tech has too few reports. Gold Coast Solar shows 8 of 10.";
    expect(checkAriAnswer(answerWith(hiddenPair, "summary", named), hiddenPair).ok).toBe(true);
    const pairFirst = "8 of 10 got a job at one path. Next Level Tech is newer.";
    expect(checkAriAnswer(answerWith(hiddenPair, "summary", pairFirst), hiddenPair).ok).toBe(true);
  });
});

describe("fix 4: name variants of the hidden program", () => {
  it.each(["Next-Level Tech saw 8 of 10.", "Next  Level Tech saw 8 of 10.", "Next Level saw 8 of 10.", "Next Level Tech. Fellowship saw 8 of 10."])(
    "8. summary %j → hidden_outcome",
    (text) => {
      expect(checkAriAnswer(answerWith(hiddenPair, "summary", text), hiddenPair)).toEqual(HIDDEN);
    },
  );

  it("9. guard: a sentence naming only the visible program passes", () => {
    expect(checkAriAnswer(answerWith(hiddenPair, "summary", "Gold Coast Solar Fellowship shows 8 of 10."), hiddenPair).ok).toBe(true);
  });
});

describe("fix 5: 'e.g.' / 'i.e.' / 'vs.' never end a sentence for the hidden check", () => {
  it.each([
    ["summary", "8 of 10 got a job, i.e. Next Level Tech grads."],
    ["summary", "Eight of ten got a job, e.g. Next Level Tech Fellowship grads."],
    ["summary", "Next Level Tech vs. Gold Coast Solar: 8 of 10 each."],
    ["tradeoff", "8 of 10 got a job, i.e. Next Level Tech grads."],
  ] as [Field, string][])("10. %s %j → hidden_outcome", (field, text) => {
    expect(checkAriAnswer(answerWith(hiddenPair, field, text), hiddenPair)).toEqual(HIDDEN);
  });

  it("11. guard: 'p.m.' followed by a capital still starts a new sentence", () => {
    const text = "Next Level Tech has classes in the p.m. Gold Coast Solar Fellowship shows 8 of 10.";
    expect(checkAriAnswer(answerWith(hiddenPair, "summary", text), hiddenPair).ok).toBe(true);
  });
});

describe("fix 6: more abbreviations keep the hidden check's sentence together (that check only)", () => {
  it.each([
    "Next Level Tech runs 6 wks. and 8 of 10 got a job.",
    "Next Level Tech runs 6 mos. and 8 out of 10 got a job.",
    "Next Level Tech runs 6 hr. and 8 of 10 got a job.",
    "Next Level Tech covers coding, etc. and 8 of 10 got a job.",
    "Next Level Tech Inc. saw 8 of 10 get a job.",
  ])("12. summary %j → hidden_outcome", (text) => {
    expect(checkAriAnswer(answerWith(hiddenPair, "summary", text), hiddenPair)).toEqual(HIDDEN);
  });

  it("13. guard: a capital after the abbreviation still starts a new sentence", () => {
    const text = "Next Level Tech runs a few wks. Gold Coast Solar shows 8 of 10.";
    expect(checkAriAnswer(answerWith(hiddenPair, "summary", text), hiddenPair).ok).toBe(true);
  });

  it("14. the length counter keeps its short list ('wks.' still ends a sentence there)", () => {
    expect(countSentences("It runs 6 wks. and then pays.")).toBe(2);
  });
});

// Review round (U27): the wider pair pattern must never hide a pair main would have read, a name with no a-z/0-9 still
// matches its raw text, and fix 6 gets a case only it can catch.
describe("review: stricter only, guarded", () => {
  it("15. H1: 'X of those Y of Z' still reads 'Y of Z' as a pair (a made-up 7 of 10 → unknown_pair)", () => {
    expect(checkAriAnswer(answerWith(trio, "summary", "6 of those 7 of 10 got a job."), trio)).toEqual({ ok: false, reason: "unknown_pair" });
    expect(checkAriAnswer(answerWith(trio, "summary", "6 out of the 7 of 10 got a job."), trio)).toEqual({ ok: false, reason: "unknown_pair" });
  });

  it("16. M2: fix 6 alone — 'wks.' keeps the hidden name with the pair in a visible program's line", () => {
    const text = "Next Level Tech runs 6 wks. and 8 of 10 got a job.";
    expect(checkAriAnswer(answerWith(hiddenPair, `${GOLD}.longView`, text), hiddenPair)).toEqual(HIDDEN);
  });

  it("17. L2: a hidden program whose name has no a-z/0-9 still matches its raw name", () => {
    const odd: AriInput = { ...hiddenPair, programs: hiddenPair.programs.map((p) => (p.hidden ? { ...p, name: "★ ★" } : p)) };
    expect(checkAriAnswer(answerWith(odd, "summary", "★ ★ saw 8 of 10."), odd)).toEqual(HIDDEN);
  });
});

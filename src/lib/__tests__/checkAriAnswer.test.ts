import { describe, it, expect } from "vitest";
import { checkAriAnswer, type AriAnswer } from "@/lib/ari/checkAriAnswer";
import { HIDDEN_PAIR_IDS, TRIO_IDS, seedComparison } from "./ariFixtures";

const trio = seedComparison(TRIO_IDS);
const hiddenPair = seedComparison(HIDDEN_PAIR_IDS);

// A neutral, factual answer for the demo trio: every number comes from the comparison.
function trioAnswer(): AriAnswer {
  return {
    summary:
      "CashOut Crew pays the most per hour, but 2 of 11 got a job within 90 days of leaving. Gold Coast Solar Fellowship shows 8 of 10, and Big Rig Academy pays no cash but gives training worth $6,000.",
    programs: [
      { id: "prog-cashout-crew", takeaway: "CashOut Crew pays $22–$28/hr with conditions, and 2 of 11 got a job." },
      { id: "prog-gold-coast-solar", takeaway: "Gold Coast Solar Fellowship pays $25/hr for 12 weeks, and 8 of 10 got a job." },
      { id: "prog-big-rig-academy", takeaway: "Big Rig Academy pays no cash for 6 weeks, and 6 of 7 got a job." },
    ],
    questions: ["When does the first payment arrive?", "What help do you give with finding a job afterward?"],
  };
}

function hiddenPairAnswer(): AriAnswer {
  return {
    summary: "Next Level Tech Fellowship doesn't have enough reports yet. Gold Coast Solar Fellowship shows 8 of 10.",
    programs: [
      { id: "prog-next-level-tech", takeaway: "Next Level Tech Fellowship doesn't have enough reports yet to show where it led." },
      { id: "prog-gold-coast-solar", takeaway: "Gold Coast Solar Fellowship pays $25/hr, and 8 of 10 got a job." },
    ],
    questions: ["How many people have finished the program so far?", "What does a typical week look like?"],
  };
}

const raw = (value: unknown) => JSON.stringify(value);

// Trio answer with one takeaway replaced.
function withTakeaway(index: number, takeaway: string): string {
  const a = trioAnswer();
  a.programs[index] = { ...a.programs[index], takeaway };
  return raw(a);
}

describe("checkAriAnswer: accepts", () => {
  it("1. a valid trio answer, returned unchanged", () => {
    expect(checkAriAnswer(raw(trioAnswer()), trio)).toEqual({ ok: true, answer: trioAnswer() });
  });

  it("2. a valid hidden-pair answer that gives the hidden program no outcome", () => {
    expect(checkAriAnswer(raw(hiddenPairAnswer()), hiddenPair)).toEqual({ ok: true, answer: hiddenPairAnswer() });
  });
});

describe("checkAriAnswer: JSON and shape", () => {
  it("3. rejects text that isn't JSON", () => {
    expect(checkAriAnswer("Here is my take: not json", trio)).toEqual({ ok: false, reason: "invalid_json" });
  });

  it("4. rejects a missing questions key", () => {
    const rest: Partial<AriAnswer> = trioAnswer();
    delete rest.questions;
    expect(checkAriAnswer(raw(rest), trio)).toEqual({ ok: false, reason: "bad_shape" });
  });

  it("5. rejects an extra top-level key", () => {
    expect(checkAriAnswer(raw({ ...trioAnswer(), pick: "prog-gold-coast-solar" }), trio)).toEqual({
      ok: false,
      reason: "bad_shape",
    });
  });

  it("6. rejects an extra key inside a program item", () => {
    const a = trioAnswer();
    const programs = a.programs.map((p, i) => (i === 1 ? { ...p, stars: 5 } : p));
    expect(checkAriAnswer(raw({ ...a, programs }), trio)).toEqual({ ok: false, reason: "bad_shape" });
  });

  it.each([
    ["1 question", ["Only one?"]],
    ["4 questions", ["A?", "B?", "C?", "D?"]],
  ])("7. rejects %s", (_label, questions) => {
    expect(checkAriAnswer(raw({ ...trioAnswer(), questions }), trio)).toEqual({ ok: false, reason: "bad_shape" });
  });

  it("8. rejects a summary that isn't a string", () => {
    expect(checkAriAnswer(raw({ ...trioAnswer(), summary: ["a"] }), trio)).toEqual({ ok: false, reason: "bad_shape" });
  });
});

describe("checkAriAnswer: program ids", () => {
  it("9. rejects ids out of order", () => {
    const a = trioAnswer();
    a.programs = [a.programs[1], a.programs[0], a.programs[2]];
    expect(checkAriAnswer(raw(a), trio)).toEqual({ ok: false, reason: "program_ids" });
  });

  it("10. rejects a missing id", () => {
    const a = trioAnswer();
    a.programs = a.programs.slice(0, 2);
    expect(checkAriAnswer(raw(a), trio)).toEqual({ ok: false, reason: "program_ids" });
  });

  it("11. rejects an extra id", () => {
    const a = trioAnswer();
    a.programs = [...a.programs, { id: "prog-studio-crew", takeaway: "Studio Crew is another option." }];
    expect(checkAriAnswer(raw(a), trio)).toEqual({ ok: false, reason: "program_ids" });
  });
});

describe("checkAriAnswer: text rules", () => {
  it("12. rejects a whitespace-only takeaway", () => {
    expect(checkAriAnswer(withTakeaway(0, "   "), trio)).toEqual({ ok: false, reason: "empty_text" });
  });

  it("13. rejects a blank question", () => {
    expect(checkAriAnswer(raw({ ...trioAnswer(), questions: ["When does pay start?", ""] }), trio)).toEqual({
      ok: false,
      reason: "empty_text",
    });
  });

  it("14. rejects a 3-sentence summary", () => {
    const summary = "CashOut Crew pays hourly. Gold Coast Solar Fellowship pays hourly. Big Rig Academy pays no cash.";
    expect(checkAriAnswer(raw({ ...trioAnswer(), summary }), trio)).toEqual({ ok: false, reason: "too_many_sentences" });
  });

  it("15. doesn't count a decimal like $22.50 as a sentence break (fails later, on the number)", () => {
    const summary = "CashOut Crew starts at $22.50 an hour in this note. Big Rig Academy pays no cash.";
    expect(checkAriAnswer(raw({ ...trioAnswer(), summary }), trio)).toEqual({ ok: false, reason: "unknown_number" });
  });

  it("16. rejects a 2-sentence takeaway", () => {
    expect(checkAriAnswer(withTakeaway(2, "Big Rig Academy pays no cash. It lasts 6 weeks."), trio)).toEqual({
      ok: false,
      reason: "too_many_sentences",
    });
  });
});

describe("checkAriAnswer: numbers", () => {
  it("17. rejects an invented outcome number (9 of 10)", () => {
    expect(checkAriAnswer(withTakeaway(1, "Gold Coast Solar Fellowship shows 9 of 10."), trio)).toEqual({
      ok: false,
      reason: "unknown_number",
    });
  });

  it("18. accepts $6,000 and 90 days, rejects $7,000", () => {
    expect(checkAriAnswer(withTakeaway(2, "Big Rig Academy gives $6,000 of training, and people report within 90 days."), trio).ok).toBe(true);
    expect(checkAriAnswer(withTakeaway(2, "Big Rig Academy gives $7,000 of training."), trio)).toEqual({
      ok: false,
      reason: "unknown_number",
    });
  });

  it("19. rejects an invented number written as a word (nine of ten)", () => {
    expect(checkAriAnswer(withTakeaway(1, "Gold Coast Solar Fellowship shows nine of ten."), trio)).toEqual({
      ok: false,
      reason: "unknown_number",
    });
  });

  it("20. accepts the program count as a word and the word one", () => {
    const a = hiddenPairAnswer();
    a.summary = "Two programs pay hourly in this comparison. One is newer, so it has fewer reports.";
    expect(checkAriAnswer(raw(a), hiddenPair).ok).toBe(true);
  });

  it("21. rejects a word for a count that doesn't match (three programs when two are compared)", () => {
    const a = hiddenPairAnswer();
    a.summary = "Three programs pay hourly in this comparison.";
    expect(checkAriAnswer(raw(a), hiddenPair)).toEqual({ ok: false, reason: "unknown_number" });
  });
});

describe("checkAriAnswer: banned words", () => {
  it.each([
    ["best", "Gold Coast Solar Fellowship looks best on paper."],
    ["RECOMMEND", "We RECOMMEND Gold Coast Solar Fellowship."],
    // 90 is an allowed number, so this reaches the banned-word rule instead of failing on the number.
    ["%", "Gold Coast Solar Fellowship shows 8 of 10, close to 90%."],
    ["should choose", "You should choose Gold Coast Solar Fellowship."],
    ["percent", "Gold Coast Solar Fellowship has a high percentage."],
    ["rank", "Gold Coast Solar Fellowship ranks first."],
    ["score", "Gold Coast Solar Fellowship scores well."],
  ])("22. rejects %s", (_word, takeaway) => {
    expect(checkAriAnswer(withTakeaway(1, takeaway), trio)).toEqual({ ok: false, reason: "banned_word" });
  });
});

describe("checkAriAnswer: hidden programs", () => {
  it("23. rejects outcome numbers in a hidden program's takeaway, even numbers borrowed from another program", () => {
    const a = hiddenPairAnswer();
    a.programs[0] = { ...a.programs[0], takeaway: "Next Level Tech Fellowship shows 8 of 10 got jobs." };
    expect(checkAriAnswer(raw(a), hiddenPair)).toEqual({ ok: false, reason: "hidden_outcome" });
  });

  it("24. rejects a summary sentence that names the hidden program with an X of Y", () => {
    const a = hiddenPairAnswer();
    a.summary = "Next Level Tech Fellowship shows 8 of 10. Gold Coast Solar Fellowship pays $25/hr.";
    expect(checkAriAnswer(raw(a), hiddenPair)).toEqual({ ok: false, reason: "hidden_outcome" });
  });
});

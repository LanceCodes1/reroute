import { describe, it, expect } from "vitest";
import { toAriInput } from "@/lib/ari/ariInput";
import { checkAriAnswer, type AriAnswer } from "@/lib/ari/checkAriAnswer";
import { DEMO_IDS, HIDDEN_PAIR_IDS, TRIO_IDS, seedComparison, seedProjection } from "./ariFixtures";

// Reshaped Dec 4, 2026 (Lance OK): the answer is now {summary, paths[{id, longView, stops, effort}], tradeoff, questions}.
// Tests 1–24 keep their cases and expected results; an old program "takeaway" now lives in "longView", and the
// 1-sentence rule (old test 16) is checked on "stops", which keeps that limit.
const trio = toAriInput(seedComparison(TRIO_IDS));
const hiddenPair = toAriInput(seedComparison(HIDDEN_PAIR_IDS));

// Fixed number-free lines for the new fields, so the old tests still test only what they tested before.
const STOPS = "Where people stopped isn't listed here.";
const EFFORT = "Ask about the weekly hours.";
const TRADEOFF = "Each one trades cash now against where it led.";
const path = (id: string, longView: string) => ({ id, longView, stops: STOPS, effort: EFFORT });

// A neutral, factual answer for the demo trio: every number comes from the comparison.
function trioAnswer(): AriAnswer {
  return {
    summary:
      "CashOut Crew pays the most per hour, but 2 of 11 got a job within 90 days of leaving. Gold Coast Solar Fellowship shows 8 of 10, and Big Rig Academy pays no cash but gives training worth $6,000.",
    paths: [
      path("prog-cashout-crew", "CashOut Crew pays $22–$28/hr with conditions, and 2 of 11 got a job."),
      path("prog-gold-coast-solar", "Gold Coast Solar Fellowship pays $25/hr for 12 weeks, and 8 of 10 got a job."),
      path("prog-big-rig-academy", "Big Rig Academy pays no cash for 6 weeks, and 6 of 7 got a job."),
    ],
    tradeoff: TRADEOFF,
    questions: ["When does the first payment arrive?", "What help do you give with finding a job afterward?"],
  };
}

function hiddenPairAnswer(): AriAnswer {
  return {
    summary: "Next Level Tech Fellowship doesn't have enough reports yet. Gold Coast Solar Fellowship shows 8 of 10.",
    paths: [
      path("prog-next-level-tech", "Next Level Tech Fellowship doesn't have enough reports yet to show where it led."),
      path("prog-gold-coast-solar", "Gold Coast Solar Fellowship pays $25/hr, and 8 of 10 got a job."),
    ],
    tradeoff: TRADEOFF,
    questions: ["How many people have finished the program so far?", "What does a typical week look like?"],
  };
}

const raw = (value: unknown) => JSON.stringify(value);

// Trio answer with one path's longView replaced (the old "takeaway").
function withTakeaway(index: number, takeaway: string): string {
  const a = trioAnswer();
  a.paths[index] = { ...a.paths[index], longView: takeaway };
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

  it("6. rejects an extra key inside a path item", () => {
    const a = trioAnswer();
    const paths = a.paths.map((p, i) => (i === 1 ? { ...p, stars: 5 } : p));
    expect(checkAriAnswer(raw({ ...a, paths }), trio)).toEqual({ ok: false, reason: "bad_shape" });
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
    a.paths = [a.paths[1], a.paths[0], a.paths[2]];
    expect(checkAriAnswer(raw(a), trio)).toEqual({ ok: false, reason: "program_ids" });
  });

  it("10. rejects a missing id", () => {
    const a = trioAnswer();
    a.paths = a.paths.slice(0, 2);
    expect(checkAriAnswer(raw(a), trio)).toEqual({ ok: false, reason: "program_ids" });
  });

  it("11. rejects an extra id", () => {
    const a = trioAnswer();
    a.paths = [...a.paths, path("prog-studio-crew", "Studio Crew is another option.")];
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

  it("14. rejects a 4-sentence summary (U34: limit 3)", () => {
    const summary = "CashOut Crew pays hourly. Gold Coast Solar Fellowship pays hourly. Big Rig Academy pays no cash. Ask each one.";
    expect(checkAriAnswer(raw({ ...trioAnswer(), summary }), trio)).toEqual({ ok: false, reason: "too_many_sentences" });
  });

  it("15. doesn't count a decimal like $22.50 as a sentence break (fails later, on the number)", () => {
    const summary = "CashOut Crew starts at $22.50 an hour in this note. Big Rig Academy pays no cash.";
    expect(checkAriAnswer(raw({ ...trioAnswer(), summary }), trio)).toEqual({ ok: false, reason: "unknown_number" });
  });

  it("16. rejects a 2-sentence stops line (1-sentence field)", () => {
    const a = trioAnswer();
    a.paths[2] = { ...a.paths[2], stops: "Big Rig Academy pays no cash. It lasts 6 weeks." };
    expect(checkAriAnswer(raw(a), trio)).toEqual({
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
    a.paths[0] = { ...a.paths[0], longView: "Next Level Tech Fellowship shows 8 of 10 got jobs." };
    expect(checkAriAnswer(raw(a), hiddenPair)).toEqual({ ok: false, reason: "hidden_outcome" });
  });

  it("24. rejects a summary sentence that names the hidden program with an X of Y", () => {
    const a = hiddenPairAnswer();
    a.summary = "Next Level Tech Fellowship shows 8 of 10. Gold Coast Solar Fellowship pays $25/hr.";
    expect(checkAriAnswer(raw(a), hiddenPair)).toEqual({ ok: false, reason: "hidden_outcome" });
  });
});

// ── Long view (new, Dec 4, 2026) ─────────────────────────────────────────────────────────────────────
const demo = toAriInput(seedComparison(DEMO_IDS), seedProjection(DEMO_IDS), {
  money: "this_month",
  zeroPay: "no",
  hours: "20_30",
});

// A factual long-view answer for the demo trio; every number is copied from the server's input.
function demoAnswer(): AriAnswer {
  const lv = demo.longView!;
  return {
    summary: "You said you need money coming in this month and can work about 20 to 30 hours a week. Here is how the three paths line up.",
    paths: lv.paths.map((p) => ({
      id: p.id,
      longView: `${p.name} pays ${p.today} today and ${p.year1Total} over Year 1, then ${p.year5} at Year 5.`,
      stops: p.stops.length ? `${p.stops[0].text}.` : "Not enough reports yet on where people stopped.",
      effort: `It asks ${p.effort}.`,
    })),
    tradeoff: `${lv.summary[0]}. ${lv.summary[2]}.`,
    questions: ["When does the first payment arrive?", "Is the schedule fixed or flexible?"],
  };
}
function demoWith(edit: (a: AriAnswer) => void): string {
  const a = demoAnswer();
  edit(a);
  return raw(a);
}

describe("checkAriAnswer: long view", () => {
  it("25. accepts a long-view answer built from the server's numbers", () => {
    expect(checkAriAnswer(raw(demoAnswer()), demo)).toEqual({ ok: true, answer: demoAnswer() });
  });

  it("26. accepts the picked hours range (20 to 30) and $0 when a path really has $0 months", () => {
    const answer = demoWith((a) => {
      a.tradeoff = "Peer Support Specialist Scholarship pays $0 for the first 6 months, and you said 20 to 30 hours.";
    });
    expect(checkAriAnswer(answer, demo).ok).toBe(true);
  });

  it("27. rejects an invented amount ($4,000/month)", () => {
    expect(checkAriAnswer(demoWith((a) => (a.paths[0].longView = "CashOut Crew pays $4,000/month today.")), demo)).toEqual({
      ok: false,
      reason: "unknown_number",
    });
  });

  it("28. 'Month N' is fine for a month in the data (Month 15); the bare number is not", () => {
    expect(checkAriAnswer(demoWith((a) => (a.paths[2].stops = "Someone had a job end around Month 15.")), demo).ok).toBe(true);
    expect(checkAriAnswer(demoWith((a) => (a.paths[2].stops = "Someone had a job end after 15 months.")), demo)).toEqual({
      ok: false,
      reason: "unknown_number",
    });
  });

  it("29. 'Month N' for a month not in the data is rejected (Month 4)", () => {
    expect(checkAriAnswer(demoWith((a) => (a.paths[0].stops = "Many left around Month 4.")), demo)).toEqual({
      ok: false,
      reason: "unknown_number",
    });
  });

  it("30. 'Year 1/2/3/5' labels are always fine", () => {
    const answer = demoWith((a) => (a.tradeoff = "Check Year 1, Year 2, Year 3 and Year 5 on the chart."));
    expect(checkAriAnswer(answer, demo).ok).toBe(true);
  });

  it("31. $0 is rejected when no path has a $0 month", () => {
    const noZero = toAriInput(seedComparison(["prog-cashout-crew", "prog-night-aide"]), seedProjection(["prog-cashout-crew", "prog-night-aide"]));
    const lv = noZero.longView!;
    const a: AriAnswer = {
      summary: "Here is the long view.",
      paths: lv.paths.map((p) => ({ id: p.id, longView: `${p.name} pays ${p.today} today.`, stops: "See the chart.", effort: `It asks ${p.effort}.` })),
      tradeoff: "Neither one pays $0 at the start.",
      questions: ["When does pay start?", "Is the schedule fixed?"],
    };
    expect(checkAriAnswer(raw(a), noZero)).toEqual({ ok: false, reason: "unknown_number" });
  });

  // U28 (Lance approved Dec 6): tradeoff limit 2 → 3, so the tradeoff case uses 4 sentences.
  it("32. sentence limits: longView ≤3 (U33c), effort 1, tradeoff ≤3", () => {
    const three = "One thing. Two things. Three things.";
    expect(checkAriAnswer(demoWith((a) => (a.paths[0].longView = `${three} Four things.`)), demo)).toEqual({ ok: false, reason: "too_many_sentences" });
    expect(checkAriAnswer(demoWith((a) => (a.paths[0].effort = "It is heavy. It is long.")), demo)).toEqual({ ok: false, reason: "too_many_sentences" });
    expect(checkAriAnswer(demoWith((a) => (a.tradeoff = `${three} Four things.`)), demo)).toEqual({ ok: false, reason: "too_many_sentences" });
  });

  it("33. rejects a missing tradeoff, or a path missing its effort", () => {
    const rest: Partial<AriAnswer> = demoAnswer();
    delete rest.tradeoff;
    expect(checkAriAnswer(raw(rest), demo)).toEqual({ ok: false, reason: "bad_shape" });
    const a = demoAnswer();
    const noEffort: Partial<AriAnswer["paths"][number]> = { ...a.paths[0] };
    delete noEffort.effort;
    expect(checkAriAnswer(raw({ ...a, paths: [noEffort, ...a.paths.slice(1)] }), demo)).toEqual({ ok: false, reason: "bad_shape" });
  });

  it("34. rejects a blank tradeoff", () => {
    expect(checkAriAnswer(demoWith((a) => (a.tradeoff = "  ")), demo)).toEqual({ ok: false, reason: "empty_text" });
  });
});

describe("checkAriAnswer: never picks (new phrases)", () => {
  it.each([
    ["better", "Overnight Resident Aide is better for you."],
    ["worse", "CashOut Crew is worse over time."],
    ["go with", "Go with Overnight Resident Aide."],
    ["pick", "I would pick Peer Support Specialist Scholarship."],
    ["the right one", "Peer Support Specialist Scholarship is the right one."],
    ["you should go", "You should go for the night job."],
  ])("35. rejects %s in the tradeoff", (_w, tradeoff) => {
    expect(checkAriAnswer(demoWith((a) => (a.tradeoff = tradeoff)), demo)).toEqual({ ok: false, reason: "banned_word" });
  });
});

describe("checkAriAnswer: hidden paths in the long view", () => {
  const hiddenLv = toAriInput(seedComparison(HIDDEN_PAIR_IDS), seedProjection(HIDDEN_PAIR_IDS));
  const base = (): AriAnswer => ({
    summary: "Here is the long view.",
    paths: [
      { id: "prog-next-level-tech", longView: "Next Level Tech Fellowship has not enough info yet.", stops: "Not enough reports yet.", effort: "Ask about hours." },
      { id: "prog-gold-coast-solar", longView: "Gold Coast Solar Fellowship pays $25/hr.", stops: "See the chart.", effort: "Ask about hours." },
    ],
    tradeoff: "Gold Coast Solar Fellowship shows 8 of 10 got a job.",
    questions: ["How many have finished?", "What is a typical week?"],
  });

  it("36. accepts a hidden path with no X of Y", () => {
    expect(checkAriAnswer(raw(base()), hiddenLv).ok).toBe(true);
  });
  it("37. rejects X of Y in a hidden path's stops line", () => {
    const a = base();
    a.paths[0].stops = "8 of 10 left early.";
    expect(checkAriAnswer(raw(a), hiddenLv)).toEqual({ ok: false, reason: "hidden_outcome" });
  });
  it("38. rejects a tradeoff sentence that names the hidden path with an X of Y", () => {
    const a = base();
    a.tradeoff = "Next Level Tech Fellowship shows 8 of 10.";
    expect(checkAriAnswer(raw(a), hiddenLv)).toEqual({ ok: false, reason: "hidden_outcome" });
  });
});

// ── Review round 1 fixes (Dec 5, 2026): pairs, dollar placement, number words, more never-pick phrases ──
describe("checkAriAnswer: every X of Y is a real pair", () => {
  it("39. rejects '20 of 30' built from the picked hours range", () => {
    expect(checkAriAnswer(demoWith((a) => (a.paths[1].stops = "20 of 30 got a job.")), demo)).toEqual({ ok: false, reason: "unknown_pair" });
  });
  it("40. rejects '5 of 8' built from a stop count and 8 weeks", () => {
    expect(checkAriAnswer(demoWith((a) => (a.paths[0].stops = "5 of 8 got a job.")), demo)).toEqual({ ok: false, reason: "unknown_pair" });
  });
  it("41. rejects a made-up pair written in words (five of eight)", () => {
    expect(checkAriAnswer(demoWith((a) => (a.tradeoff = "Five of eight people left early.")), demo)).toEqual({ ok: false, reason: "unknown_pair" });
  });
  it("42. accepts real pairs: an outcome (6 of 7) and a stop (1 of 9)", () => {
    const answer = demoWith((a) => {
      a.paths[1].stops = "6 of 7 got a job within 90 days of leaving.";
      a.paths[2].stops = "1 of 9 left early around Month 2.";
    });
    expect(checkAriAnswer(answer, demo).ok).toBe(true);
  });
});

describe("checkAriAnswer: dollar amounts stay with their path", () => {
  it("43. rejects another path's amount inside a path's own lines", () => {
    expect(checkAriAnswer(demoWith((a) => (a.paths[0].longView = "CashOut Crew comes to $23,725 over Year 1.")), demo)).toEqual({
      ok: false,
      reason: "misplaced_amount",
    });
    expect(checkAriAnswer(demoWith((a) => (a.paths[2].effort = "It pays less than $3,802/month at first.")), demo)).toEqual({
      ok: false,
      reason: "misplaced_amount",
    });
  });
  it("44. in the trade-off, an amount must belong to a path named in that sentence", () => {
    expect(checkAriAnswer(demoWith((a) => (a.tradeoff = "CashOut Crew comes to $23,725 over Year 1.")), demo)).toEqual({
      ok: false,
      reason: "misplaced_amount",
    });
    expect(checkAriAnswer(demoWith((a) => (a.tradeoff = "Peer Support Specialist Scholarship comes to $23,725 over Year 1.")), demo).ok).toBe(true);
  });
  it("45. a path's short name (its first two words) counts as naming it", () => {
    expect(checkAriAnswer(demoWith((a) => (a.tradeoff = "Peer Support has 6 months at $0 and comes to $23,725 over Year 1.")), demo).ok).toBe(true);
  });
  it("46. summary-row amounts are fine in the summary and trade-off", () => {
    expect(checkAriAnswer(demoWith((a) => (a.summary = "The highest Year 1 total is $41,714.")), demo).ok).toBe(true);
  });
  it("47. one sentence may name two paths and give both their amounts", () => {
    const tradeoff = "CashOut Crew pays $3,802/month today, while Peer Support Specialist Scholarship pays $0/month today.";
    expect(checkAriAnswer(demoWith((a) => (a.tradeoff = tradeoff)), demo).ok).toBe(true);
  });
});

describe("checkAriAnswer: number words above twenty", () => {
  it("48. rejects 'forty thousand' (not in the input)", () => {
    expect(checkAriAnswer(demoWith((a) => (a.paths[1].longView = "If hired, it comes to about forty thousand over Year 1.")), demo)).toEqual({
      ok: false,
      reason: "unknown_number",
    });
  });
  it("49. 'thirty hours' only when 30 is in the input (picked 'About 20 to 30')", () => {
    const line = (a: AriAnswer) => (a.paths[0].effort = "It asks more than thirty hours a week.");
    expect(checkAriAnswer(demoWith(line), demo).ok).toBe(true);
    const noHours = toAriInput(seedComparison(DEMO_IDS), seedProjection(DEMO_IDS), { money: "not_sure", zeroPay: "not_sure", hours: "under_20" });
    const a = demoAnswer();
    a.summary = "Here is how the three paths line up.";
    line(a);
    expect(checkAriAnswer(raw(a), noHours)).toEqual({ ok: false, reason: "unknown_number" });
  });
  it("50. accepts compound words that are in the input (twenty-three hours)", () => {
    expect(checkAriAnswer(demoWith((a) => (a.paths[2].effort = "It asks twenty-three hours a week.")), demo).ok).toBe(true);
  });
  it("51. 'one' and the program count as a word are still fine", () => {
    expect(checkAriAnswer(demoWith((a) => (a.tradeoff = "One of the three paths starts at $0/month, Peer Support.")), demo).ok).toBe(true);
  });
});

describe("checkAriAnswer: never picks (round 1 phrases)", () => {
  it.each([
    ["clear winner", "Peer Support Specialist Scholarship is the clear winner at Year 5."],
    ["on top", "Overnight Resident Aide comes out on top over Year 1."],
    ["I'd suggest", "I'd suggest looking at CashOut Crew first."],
  ])("52. rejects %s", (_w, tradeoff) => {
    expect(checkAriAnswer(demoWith((a) => (a.tradeoff = tradeoff)), demo)).toEqual({ ok: false, reason: "banned_word" });
  });
});

// ── Guard change (Lance OK, Dec 5, 2026): "$0" for a path that never pays $0 ─────────────────────────
// Reason: live asks 3 and 6 fell back on true lines like "CashOut Crew … 0 months at $0" / "no $0 months".
// "$0" now counts for a named path only in "N months at $0" (N = that path's months-at-$0 count) or
// "no $0 months" (only when that count is 0). Any other "$0" still has to be the path's own amount.
describe("checkAriAnswer: narrow $0 rule", () => {
  it("53. accepts '0 months at $0' for paths whose count is 0 (live ask 3)", () => {
    const tradeoff =
      "CashOut Crew and Overnight Resident Aide both pay from Month 1 with 0 months at $0, but CashOut Crew drops to $523/month at Year 5.";
    expect(checkAriAnswer(demoWith((a) => (a.tradeoff = tradeoff)), demo).ok).toBe(true);
  });
  it("54. accepts 'no $0 months' for paths whose count is 0 (live ask 6)", () => {
    const tradeoff = "CashOut Crew and Overnight Resident Aide fit your need for pay with no $0 months.";
    expect(checkAriAnswer(demoWith((a) => (a.tradeoff = tradeoff)), demo).ok).toBe(true);
  });
  it("55. still rejects '<path> pays $0 today' for a path that pays in Month 1", () => {
    expect(checkAriAnswer(demoWith((a) => (a.tradeoff = "CashOut Crew pays $0 today.")), demo)).toEqual({ ok: false, reason: "misplaced_amount" });
    expect(checkAriAnswer(demoWith((a) => (a.paths[0].longView = "CashOut Crew pays $0 today.")), demo)).toEqual({
      ok: false,
      reason: "misplaced_amount",
    });
  });
  it("56. rejects a wrong count ('CashOut Crew has 6 months at $0'; its count is 0)", () => {
    expect(checkAriAnswer(demoWith((a) => (a.tradeoff = "CashOut Crew has 6 months at $0.")), demo)).toEqual({ ok: false, reason: "misplaced_amount" });
  });
  it("57. rejects 'no $0 months' for a path that has them (Peer Support has 6)", () => {
    expect(checkAriAnswer(demoWith((a) => (a.tradeoff = "Peer Support has no $0 months.")), demo)).toEqual({ ok: false, reason: "misplaced_amount" });
  });
  it("58. accepts the right count in words ('six months at $0' for Peer Support)", () => {
    expect(checkAriAnswer(demoWith((a) => (a.tradeoff = "Peer Support has six months at $0.")), demo).ok).toBe(true);
  });
  it("59. works in a path's own lines too ('It has no $0 months.' for CashOut Crew)", () => {
    expect(checkAriAnswer(demoWith((a) => (a.paths[0].stops = "It has no $0 months, and 3 of 11 left early, Month 1.")), demo).ok).toBe(true);
  });
  it("60. with no $0 path in the comparison: the phrase passes, '$0 today' still fails", () => {
    const pair = ["prog-cashout-crew", "prog-night-aide"];
    const input = toAriInput(seedComparison(pair), seedProjection(pair));
    const lv = input.longView!;
    const answer = (tradeoff: string): AriAnswer => ({
      summary: "Here is the long view.",
      paths: lv.paths.map((p) => ({ id: p.id, longView: `${p.name} pays ${p.today} today.`, stops: "See the chart.", effort: `It asks ${p.effort}.` })),
      tradeoff,
      questions: ["When does pay start?", "Is the schedule fixed?"],
    });
    expect(checkAriAnswer(raw(answer("CashOut Crew and Overnight Resident Aide have no $0 months.")), input).ok).toBe(true);
    expect(checkAriAnswer(raw(answer("CashOut Crew pays $0 today.")), input).ok).toBe(false);
    expect(checkAriAnswer(raw(answer("Both have no $0 months.")), input).ok).toBe(false); // no path named
  });
});

// ── Last guard round (Lance OK, Dec 5, 2026): review 2 mediums M1–M3 ─────────────────────────────────
describe("checkAriAnswer: M1, other pair forms are pairs too", () => {
  const hiddenLv = toAriInput(seedComparison(HIDDEN_PAIR_IDS), seedProjection(HIDDEN_PAIR_IDS));
  const hiddenBase = (): AriAnswer => ({
    summary: "Here is the long view.",
    paths: [
      { id: "prog-next-level-tech", longView: "Next Level Tech Fellowship pays $2,500/month today.", stops: "Not enough reports yet.", effort: "Ask about hours." },
      { id: "prog-gold-coast-solar", longView: "Gold Coast Solar Fellowship pays $25/hr.", stops: "See the chart.", effort: "Ask about hours." },
    ],
    tradeoff: "Gold Coast Solar Fellowship shows 8 of 10 got a job.",
    questions: ["How many have finished?", "What is a typical week?"],
  });

  it.each(["2 out of 9 left early.", "3 of the 9 left early.", "3/9 left early."])("61. rejects a made-up pair: %s", (stops) => {
    expect(checkAriAnswer(demoWith((a) => (a.paths[2].stops = stops)), demo)).toEqual({ ok: false, reason: "unknown_pair" });
  });
  it("62. accepts real pairs in those forms", () => {
    const answer = demoWith((a) => {
      a.paths[0].stops = "3 out of 11 left early, Month 1.";
      a.paths[1].stops = "6/7 got a job within 90 days of leaving.";
      a.paths[2].stops = "1 of the 9 had a job end, Month 15.";
    });
    expect(checkAriAnswer(answer, demo).ok).toBe(true);
  });
  it.each(["Next Level Tech Fellowship: 8 out of 10 got a job.", "Next Level Tech Fellowship shows 8 of the 10.", "Next Level Tech Fellowship shows 8/10."])(
    "63. rejects a hidden path's borrowed pair in a shared sentence: %s",
    (summary) => {
      const a = hiddenBase();
      a.summary = summary;
      expect(checkAriAnswer(raw(a), hiddenLv)).toEqual({ ok: false, reason: "hidden_outcome" });
    },
  );
  it.each(["8 out of 10 left early.", "8/10 left early."])("64. rejects a pair in a hidden path's own line: %s", (stops) => {
    const a = hiddenBase();
    a.paths[0].stops = stops;
    expect(checkAriAnswer(raw(a), hiddenLv)).toEqual({ ok: false, reason: "hidden_outcome" });
  });
  it.each([
    ["half", "About half of people left early."],
    ["one in three", "One in three left early."],
    ["1 in 3", "About 1 in 3 left early."],
    ["you should take", "You should take CashOut Crew."],
  ])("65. rejects %s", (_w, tradeoff) => {
    expect(checkAriAnswer(demoWith((a) => (a.tradeoff = tradeoff)), demo)).toEqual({ ok: false, reason: "banned_word" });
  });
});

describe("checkAriAnswer: M2, a $0 phrase must match the path it describes", () => {
  it("66. rejects another path's count ('Unlike Peer Support…, CashOut Crew has 6 months at $0')", () => {
    const tradeoff = "Unlike Peer Support Specialist Scholarship, CashOut Crew has 6 months at $0.";
    expect(checkAriAnswer(demoWith((a) => (a.tradeoff = tradeoff)), demo)).toEqual({ ok: false, reason: "misplaced_amount" });
  });
  it("67. 'no $0 months' with two paths named needs both counts at 0", () => {
    const tradeoff = "CashOut Crew and Peer Support Specialist Scholarship have no $0 months.";
    expect(checkAriAnswer(demoWith((a) => (a.tradeoff = tradeoff)), demo)).toEqual({ ok: false, reason: "misplaced_amount" });
  });
  it.each([
    "CashOut Crew drops to $523/month at Year 5 while Peer Support Specialist Scholarship reaches $4,806/month after 6 months at $0.",
    "CashOut Crew and Overnight Resident Aide pay from Month 1, and Peer Support Specialist Scholarship has 6 months at $0.",
    // U33 (Lance OK, Dec 7): reworded from "Peer Support fits your hours, …" — the checker now rejects "fits";
    // this case still tests a multi-path sentence with a $0 count.
    "Peer Support's hours are closer to yours, but it has 6 months at $0.",
  ])("68. accepts true sentences that name several paths (live-ask wording): %s", (tradeoff) => {
    expect(checkAriAnswer(demoWith((a) => (a.tradeoff = tradeoff)), demo).ok).toBe(true);
  });
});

describe("checkAriAnswer: M3, 'pays from Month 1' and 'no $0 months' need a known Year 1", () => {
  const hiddenLv = toAriInput(seedComparison(HIDDEN_PAIR_IDS), seedProjection(HIDDEN_PAIR_IDS));
  const base = (): AriAnswer => ({
    summary: "Here is the long view.",
    paths: [
      { id: "prog-next-level-tech", longView: "Next Level Tech Fellowship pays $2,500/month today.", stops: "Not enough reports yet.", effort: "Ask about hours." },
      { id: "prog-gold-coast-solar", longView: "Gold Coast Solar Fellowship pays $4,345/month today.", stops: "See the chart.", effort: "Ask about hours." },
    ],
    tradeoff: "Gold Coast Solar Fellowship pays from Month 1.",
    questions: ["How many have finished?", "What is a typical week?"],
  });

  it("69. a path with a fully known Year 1 can still say it (Gold Coast)", () => {
    const a = base();
    a.paths[1].longView = "Gold Coast Solar Fellowship pays $4,345/month today and pays from Month 1, with no $0 months.";
    expect(checkAriAnswer(raw(a), hiddenLv).ok).toBe(true);
  });
  it.each([
    ["own line", (a: AriAnswer) => (a.paths[0].longView = "Next Level Tech Fellowship pays from Month 1.")],
    ["own line, no $0 months", (a: AriAnswer) => (a.paths[0].longView = "It has no $0 months.")],
    ["own line, 0 months at $0", (a: AriAnswer) => (a.paths[0].longView = "It has 0 months at $0.")],
    ["trade-off", (a: AriAnswer) => (a.tradeoff = "Next Level Tech Fellowship pays from Month 1.")],
    ["trade-off, both named", (a: AriAnswer) => (a.tradeoff = "Next Level Tech Fellowship and Gold Coast Solar Fellowship have no $0 months.")],
  ])("70. rejects it for Next Level Tech (Months 7–12 unknown): %s", (_w, edit) => {
    const a = base();
    edit(a);
    expect(checkAriAnswer(raw(a), hiddenLv)).toEqual({ ok: false, reason: "misplaced_amount" });
  });
  it("71. rejects 'pays from Month 1' for a path that first pays in Month 7 (Peer Support)", () => {
    expect(checkAriAnswer(demoWith((a) => (a.tradeoff = "Peer Support pays from Month 1.")), demo)).toEqual({ ok: false, reason: "misplaced_amount" });
    expect(checkAriAnswer(demoWith((a) => (a.paths[2].longView = "It pays from Month 1.")), demo)).toEqual({ ok: false, reason: "misplaced_amount" });
  });
});

// Lance's M2 correction (Dec 5, 2026): "no $0 months" is checked against the path in its own clause, like "N months at $0".
describe("checkAriAnswer: 'no $0 months' checks the path in its own clause", () => {
  it.each([
    "Peer Support has 6 months at $0, while CashOut Crew has no $0 months.",
    "CashOut Crew has no $0 months, but Peer Support has 6 months at $0.",
  ])("72. accepts a true contrast: %s", (tradeoff) => {
    expect(checkAriAnswer(demoWith((a) => (a.tradeoff = tradeoff)), demo).ok).toBe(true);
  });
  it("73. still rejects it for the path in its own clause (Peer Support has 6)", () => {
    const tradeoff = "CashOut Crew has 6 months at $0, while Peer Support has no $0 months.";
    expect(checkAriAnswer(demoWith((a) => (a.tradeoff = tradeoff)), demo)).toEqual({ ok: false, reason: "misplaced_amount" });
  });
});

// Hidden-name check also matches the short name (trailing Fellowship/Program/Training/Academy/Apprenticeship dropped).
describe("checkAriAnswer: hidden program's short name", () => {
  const hiddenLv = toAriInput(seedComparison(HIDDEN_PAIR_IDS), seedProjection(HIDDEN_PAIR_IDS));
  const base = (summary: string): AriAnswer => ({
    summary,
    paths: [
      { id: "prog-next-level-tech", longView: "Next Level Tech Fellowship pays $2,500/month today.", stops: "Not enough reports yet.", effort: "Ask about hours." },
      { id: "prog-gold-coast-solar", longView: "Gold Coast Solar Fellowship pays $25/hr.", stops: "See the chart.", effort: "Ask about hours." },
    ],
    tradeoff: "Gold Coast Solar Fellowship shows 8 of 10 got a job.",
    questions: ["How many have finished?", "What is a typical week?"],
  });
  it("74. rejects 'Next Level Tech shows 8 of 10 got a job.'", () => {
    expect(checkAriAnswer(raw(base("Next Level Tech shows 8 of 10 got a job.")), hiddenLv)).toEqual({ ok: false, reason: "hidden_outcome" });
  });
  it("75. the short name with no pair is fine", () => {
    expect(checkAriAnswer(raw(base("Next Level Tech doesn't have enough reports yet.")), hiddenLv).ok).toBe(true);
  });
});

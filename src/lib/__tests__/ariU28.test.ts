import { describe, it, expect } from "vitest";
import { checkAriAnswer, sentenceOverrun, type AriAnswer } from "@/lib/ari/checkAriAnswer";
import { ARI_SYSTEM_PROMPT, buildUserMessage } from "@/lib/ari/prompt";
import { allowedNumbers, toAriInput, type AriInput } from "@/lib/ari/ariInput";
import { DEMO_IDS, HIDDEN_PAIR_IDS, seedComparison, seedProjection } from "./ariFixtures";

// U28 (Dec 6, 2026, Lance approved):
// 1. Length rule only: tradeoff allows up to 3 sentences (was 2); every other limit and every fact check is unchanged.
//    Reason: production logs showed both real fallbacks were "tradeoff: 3 > 2".
// 2. Exact count: for a path whose months at $0 is known, Ari says the exact count ("6 months at $0"), never
//    "a few months without pay". Unknown stays "not enough info". The guard's count check was tightened in review
//    rounds 2–4 (other wordings, whole numbers, questions naming a path); see the U28 log entry.
const demo = toAriInput(seedComparison(DEMO_IDS), seedProjection(DEMO_IDS));
const PEER = "prog-peer-support";

function demoAnswer(input: AriInput = demo): AriAnswer {
  return {
    summary: "Here is how the paths line up.",
    paths: input.programs.map((p) => ({ id: p.id, longView: `${p.name} is one option.`, stops: "See the chart.", effort: "Ask about hours." })),
    tradeoff: "Each path trades cash now against pay later.",
    questions: ["When does pay start?", "What help comes after?"],
  };
}
const raw = (edit: (a: AriAnswer) => void, input: AriInput = demo) => {
  const a = demoAnswer(input);
  edit(a);
  return JSON.stringify(a);
};
const THREE = "Each path trades cash now against pay later. Some pay from the start. Others take longer.";
const FOUR = `${THREE} Ask each program.`;

describe("U28 change 1: tradeoff up to 3 sentences; nothing else moves", () => {
  it("1. a 3-sentence tradeoff passes", () => {
    expect(checkAriAnswer(raw((a) => (a.tradeoff = THREE)), demo).ok).toBe(true);
  });

  it("2. a 4-sentence tradeoff is still rejected", () => {
    expect(checkAriAnswer(raw((a) => (a.tradeoff = FOUR)), demo)).toEqual({ ok: false, reason: "too_many_sentences" });
  });

  it("3. every other limit is unchanged: summary 3 (U34), longView 3 (U33c), stops 1, effort 1", () => {
    const tooLong = { ok: false, reason: "too_many_sentences" };
    expect(checkAriAnswer(raw((a) => (a.summary = FOUR)), demo)).toEqual(tooLong); // U34: summary limit 3
    expect(checkAriAnswer(raw((a) => (a.paths[0].longView = FOUR)), demo)).toEqual(tooLong); // U33c: longView limit 3
    expect(checkAriAnswer(raw((a) => (a.paths[0].stops = "Some left. Some stayed.")), demo)).toEqual(tooLong);
    expect(checkAriAnswer(raw((a) => (a.paths[0].effort = "It is heavy. It is long.")), demo)).toEqual(tooLong);
  });

  it("4. the overrun log uses the new limit", () => {
    expect(sentenceOverrun(raw((a) => (a.tradeoff = THREE)))).toBeNull();
    expect(sentenceOverrun(raw((a) => (a.tradeoff = FOUR)))).toBe("tradeoff: 4 > 3");
  });

  it("5. the prompt tells Ari 3 for tradeoff and keeps 2 for summary and longView", () => {
    expect(ARI_SYSTEM_PROMPT).toContain('"tradeoff": at most 3 sentences');
    expect(ARI_SYSTEM_PROMPT).toContain('"summary": at most 2 sentences');
    expect(ARI_SYSTEM_PROMPT).toContain('"longView": at most 2 sentences');
  });
});

describe("U28 change 2: exact months at $0 when the count is known", () => {
  it("6. the prompt asks for the exact count for a path, and keeps 'a few months without pay' for repeating their answer only", () => {
    expect(ARI_SYSTEM_PROMPT).toContain('For a path with months at $0, write the exact count from zeroPayMonths, like "6 months at $0"');
    expect(ARI_SYSTEM_PROMPT).toContain('never "a few months without pay" for a path');
    expect(ARI_SYSTEM_PROMPT).toContain('When you repeat their answers, say "a few months without pay"');
  });

  it("7. guard: the exact count passes, a wrong count still fails", () => {
    const peer = demo.longView!.paths.find((p) => p.id === PEER)!;
    expect(peer.zeroPayMonths).toBe(6);
    const i = demo.programs.findIndex((p) => p.id === PEER);
    expect(checkAriAnswer(raw((a) => (a.paths[i].longView = "It has 6 months at $0.")), demo).ok).toBe(true);
    expect(checkAriAnswer(raw((a) => (a.paths[i].longView = "It has 5 months at $0.")), demo)).toEqual({ ok: false, reason: "misplaced_amount" });
  });

  it("8. unknown stays 'not enough info': the message says so, and any count for that path fails", () => {
    const ids = ["prog-chair-ready", "prog-cashout-crew"];
    const input = toAriInput(seedComparison(ids), seedProjection(ids));
    const chair = input.longView!.paths.find((p) => p.id === "prog-chair-ready")!;
    expect(chair.zeroPayMonths).toBeNull();
    expect(buildUserMessage(input, null)).toContain('"zeroPayMonths":"not enough info"');
    // L1 (review): pinned to the count rule's reason, not just "rejected".
    const r = checkAriAnswer(raw((a) => (a.paths[0].longView = "It has 6 months at $0."), input), input);
    expect(r).toEqual({ ok: false, reason: "misplaced_amount" });
  });
});

// Review of PR #36 (Lance: fix H1, M1, M2, L1, L2; stricter only).
describe("review H1 + L2: the third tradeoff sentence can't carry a hidden program's outcome", () => {
  const hiddenPair = toAriInput(seedComparison(HIDDEN_PAIR_IDS));
  const HIDDEN = { ok: false, reason: "hidden_outcome" };

  it("9. hidden name, then a filler sentence, then an unnamed pair → hidden_outcome", () => {
    const text = "Next Level Tech has few reports. It takes time. 8 of 10 got a job within 90 days.";
    expect(checkAriAnswer(raw((a) => (a.tradeoff = text), hiddenPair), hiddenPair)).toEqual(HIDDEN);
  });

  it("10. guard: when a visible program is the most recent one named, the unnamed pair is its own and passes", () => {
    const text = "Next Level Tech has few reports. Gold Coast Solar pays more. 8 of 10 got a job.";
    expect(checkAriAnswer(raw((a) => (a.tradeoff = text), hiddenPair), hiddenPair).ok).toBe(true);
  });
});

describe("review M1: a $0 count in other wording is checked against its own path", () => {
  const idx = (id: string) => demo.programs.findIndex((p) => p.id === id);
  const MISPLACED = { ok: false, reason: "misplaced_amount" };

  it.each([
    ["prog-night-aide", "It has 6 months without pay."],
    ["prog-night-aide", "It has six months with no pay."],
    ["prog-cashout-crew", "It has 6 unpaid months."],
    ["prog-cashout-crew", "It has 6 months unpaid."],
  ])("11. %s line %j (that path has no unpaid months) → misplaced_amount", (id, text) => {
    expect(checkAriAnswer(raw((a) => (a.paths[idx(id)].longView = text)), demo)).toEqual(MISPLACED);
  });

  it("12. in the tradeoff, the count must fit the named path", () => {
    expect(checkAriAnswer(raw((a) => (a.tradeoff = "Overnight Resident Aide has 6 months without pay.")), demo)).toEqual(MISPLACED);
  });

  it("13. a path whose count is unknown can't be given one in any wording", () => {
    const ids = ["prog-chair-ready", "prog-cashout-crew"];
    const input = toAriInput(seedComparison(ids), seedProjection(ids));
    expect(checkAriAnswer(raw((a) => (a.paths[0].longView = "It has 6 months without pay."), input), input)).toEqual(MISPLACED);
  });

  it("14. guard: the right count for the right path passes in each wording", () => {
    for (const text of ["It has 6 months without pay.", "It has 6 unpaid months.", "It has six months with no pay."]) {
      expect(checkAriAnswer(raw((a) => (a.paths[idx(PEER)].longView = text)), demo).ok, text).toBe(true);
    }
  });
});

describe("review M2: questions get the same per-path $0 check", () => {
  const MISPLACED = { ok: false, reason: "misplaced_amount" };

  it.each(["Why does Overnight Resident Aide have 6 months at $0?", "Does CashOut Crew pay $0 at first?"])(
    "15. question %j → misplaced_amount",
    (q) => {
      expect(checkAriAnswer(raw((a) => (a.questions = [q, "When does pay start?"])), demo)).toEqual(MISPLACED);
    },
  );

  it("16. guard: a right count for the named path, and plain questions, pass", () => {
    const qs = ["Why does Peer Support Specialist Scholarship have 6 months at $0?", "When does pay start?"];
    expect(checkAriAnswer(raw((a) => (a.questions = qs)), demo).ok).toBe(true);
  });
});

// Last review round on PR #36 (Lance: fix H-a, H-b; M-a option (a); L-a wordings as tests; stricter only).
describe("round 3: count phrases use the whole number, and cutting a phrase can't hide a pair", () => {
  const idx = (id: string) => demo.programs.findIndex((p) => p.id === id);
  const MISPLACED = { ok: false, reason: "misplaced_amount" };
  const UNKNOWN_PAIR = { ok: false, reason: "unknown_pair" };

  it.each([
    ["path line", (a: AriAnswer) => (a.paths[idx(PEER)].longView = "It has forty six months without pay.")],
    ["path line, old wording", (a: AriAnswer) => (a.paths[idx(PEER)].longView = "It has forty six months at $0.")],
    ["tradeoff", (a: AriAnswer) => (a.tradeoff = "Peer Support Specialist Scholarship has forty six months without pay.")],
  ] as [string, (a: AriAnswer) => void][])("17. H-a: 'forty six' is 46, not 6 (%s) → misplaced_amount", (_l, edit) => {
    expect(checkAriAnswer(raw(edit), demo)).toEqual(MISPLACED);
  });

  it("18. H-a guard: 'six' and 'forty-six'-free counts still pass when right", () => {
    expect(checkAriAnswer(raw((a) => (a.paths[idx(PEER)].longView = "It has six months at $0.")), demo).ok).toBe(true);
  });

  it.each([
    ["path line", (a: AriAnswer) => (a.paths[idx(PEER)].longView = "7 of 6 months without pay.")],
    ["path line", (a: AriAnswer) => (a.paths[idx(PEER)].longView = "1 of 6 unpaid months had a job end.")],
    ["question", (a: AriAnswer) => (a.questions = ["Peer Support Specialist Scholarship: did 7 of 6 months at $0 lead to a job?", "When does pay start?"])],
  ] as [string, (a: AriAnswer) => void][])("19. H-b: a made-up pair inside a count phrase (%s) → unknown_pair", (_l, edit) => {
    expect(checkAriAnswer(raw(edit), demo)).toEqual(UNKNOWN_PAIR);
  });
});

describe("round 3: M-a option (a): the question check applies only to questions that name a path", () => {
  it.each([
    "What happens during the 6 months at $0?",
    "Is there any help during the 6 unpaid months?",
    "Does pay start from Month 1?",
    "Does the $20/hr include nights?",
  ])("20. a question that names no path behaves as on main: %j passes", (q) => {
    expect(checkAriAnswer(raw((a) => (a.questions = [q, "When does pay start?"])), demo).ok).toBe(true);
  });
});

describe("round 3: L-a more count wordings are checked per path", () => {
  const idx = (id: string) => demo.programs.findIndex((p) => p.id === id);
  const WORDINGS = [
    "It has 6 months without a paycheck.",
    "It has no pay for 6 months.",
    "It has 6 months of unpaid training.",
    "It has 6 months with zero pay.",
    "It has 6 months before the first paycheck.",
  ];

  it.each(WORDINGS)("21. Overnight Resident Aide (no unpaid months): %j → misplaced_amount", (text) => {
    expect(checkAriAnswer(raw((a) => (a.paths[idx("prog-night-aide")].longView = text)), demo)).toEqual({ ok: false, reason: "misplaced_amount" });
  });

  it.each(WORDINGS)("22. guard: Peer Support (6 unpaid months): %j passes", (text) => {
    expect(checkAriAnswer(raw((a) => (a.paths[idx(PEER)].longView = text)), demo).ok).toBe(true);
  });
});

// Review round 4 (Lance): H1 a count phrase can't start right after a digit, ".", "," or "$"; L1 "before the first
// paycheck" is checked against the first paid month minus 1; M1 prompt line. Stricter only.
describe("round 4: H1 a count phrase can't start inside a decimal or a dollar amount", () => {
  const idx = (id: string) => demo.programs.findIndex((p) => p.id === id);
  it.each(["It has 2.6 unpaid months.", "It has 0.6 months without pay.", "It costs $6 unpaid months."])(
    "23. Peer Support line %j → unknown_number (as on main)",
    (text) => {
      expect(checkAriAnswer(raw((a) => (a.paths[idx(PEER)].longView = text)), demo)).toEqual({ ok: false, reason: "unknown_number" });
    },
  );

  it("24. the hole main already had: 'It has 9.6 months at $0.' is now rejected", () => {
    // Main accepted this, so there is no main reason to match; it must not pass.
    expect(checkAriAnswer(raw((a) => (a.paths[idx(PEER)].longView = "It has 9.6 months at $0.")), demo).ok).toBe(false);
  });

  it("25. guard: a plain count after a space still works", () => {
    expect(checkAriAnswer(raw((a) => (a.paths[idx(PEER)].longView = "It has 6 unpaid months, then pays.")), demo).ok).toBe(true);
  });
});

describe("round 4: L1 'before the first paycheck' is checked against the first paid month minus 1", () => {
  it("26. a path with $0 months that still first pays in Month 1 can't say 'N months before the first paycheck'", () => {
    const ids = ["prog-eastside-culinary", "prog-cashout-crew"];
    const input = toAriInput(seedComparison(ids), seedProjection(ids));
    const east = input.longView!.paths.find((p) => p.id === "prog-eastside-culinary")!;
    expect(east.firstPaidMonth).toBe("Month 1");
    const n = east.zeroPayMonths!;
    expect(n).toBeGreaterThan(0);
    const r = checkAriAnswer(raw((a) => (a.paths[0].longView = `It has ${n} months before the first paycheck.`), input), input);
    expect(r).toEqual({ ok: false, reason: "misplaced_amount" });
  });

  it("27. guard: Peer Support (first pays Month 7) can say '6 months before the first paycheck'", () => {
    const i = demo.programs.findIndex((p) => p.id === PEER);
    expect(demo.longView!.paths.find((p) => p.id === PEER)!.firstPaidMonth).toBe("Month 7");
    expect(checkAriAnswer(raw((a) => (a.paths[i].longView = "It has 6 months before the first paycheck.")), demo).ok).toBe(true);
  });
});

describe("round 4: M1 prompt line", () => {
  it("28. the prompt says any sentence with a months-at-$0 count names its path", () => {
    expect(ARI_SYSTEM_PROMPT).toContain("Any sentence with a months-at-$0 count names its path.");
  });
});

// Round 5 (Lance: the structural fix). Numbers are never cut out before the number check; only the "$0" inside a
// verified "N months at $0" / "no $0 months" phrase is removed. Every number in a count phrase must be in the input.
describe("round 5: count phrases never hide a number from the number check", () => {
  const idx = (input: AriInput, id: string) => input.programs.findIndex((p) => p.id === id);
  // A made-up program: Peer Support with 8 months at $0 and first pay in Month 5. 13 and 4 aren't in the input
  // (9 and 0 are, from other facts such as stop counts, so they can't show a leak here).
  const madeUp: AriInput = {
    ...demo,
    longView: {
      ...demo.longView!,
      paths: demo.longView!.paths.map((p) => (p.id === PEER ? { ...p, zeroPayMonths: 8, firstPaidMonth: "Month 5" } : p)),
    },
  };
  const UNKNOWN = { ok: false, reason: "unknown_number" };

  it("29. setup: 13 and 4 are not allowed numbers in the made-up input; 8 is", () => {
    const allowed = allowedNumbers(madeUp);
    expect(allowed.has(13)).toBe(false);
    expect(allowed.has(4)).toBe(false);
    expect(allowed.has(8)).toBe(true);
  });

  it("30. stacked phrases can't hide a number: 'It has 13 8 months at $0 unpaid months.' → unknown_number", () => {
    const r = checkAriAnswer(raw((a) => (a.paths[idx(madeUp, PEER)].longView = "It has 13 8 months at $0 unpaid months."), madeUp), madeUp);
    expect(r).toEqual(UNKNOWN);
  });

  it("31. 'N months before the first paycheck' with N not in the input → unknown_number (even though first pay is Month 5)", () => {
    const r = checkAriAnswer(raw((a) => (a.paths[idx(madeUp, PEER)].longView = "It has 4 months before the first paycheck."), madeUp), madeUp);
    expect(r).toEqual(UNKNOWN);
  });

  // Caught by the dollar check ("$ 6"), not by the count phrases; tests 30 and 31 are the ones that pin the structural fix.
  it("32. a dollar sign with a space before a count phrase is still a dollar amount → unknown_number", () => {
    expect(checkAriAnswer(raw((a) => (a.paths[idx(demo, PEER)].longView = "It has $ 6 unpaid months.")), demo)).toEqual(UNKNOWN);
  });

  it("33. guards: the verified $0 phrases and right counts still pass", () => {
    const i = idx(demo, PEER);
    for (const text of ["It has 6 months at $0.", "It has 6 unpaid months.", "It has 6 months before the first paycheck."]) {
      expect(checkAriAnswer(raw((a) => (a.paths[i].longView = text)), demo).ok, text).toBe(true);
    }
    const aide = idx(demo, "prog-night-aide");
    expect(checkAriAnswer(raw((a) => (a.paths[aide].longView = "It has no $0 months.")), demo).ok).toBe(true);
  });
});

// Round 6 (final; Lance): "$0" counts only when it stands alone, not when it starts "$0.90" or "$0,90", in both $0
// patterns and the removal step. Fixes questions naming a path (new in round 3) and main's hole in other fields.
describe("round 6: '$0' must stand alone", () => {
  const i = demo.programs.findIndex((p) => p.id === PEER);

  it.each([
    "Why does Peer Support Specialist Scholarship have 6 months at $0.90?",
    "Does Peer Support Specialist Scholarship have 6 months at $0.5?",
    "Does Peer Support Specialist Scholarship have 6 months at $0.06?",
  ])("34. a question naming a path: %j is rejected", (q) => {
    expect(checkAriAnswer(raw((a) => (a.questions = [q, "When does pay start?"])), demo).ok).toBe(false);
  });

  it("35. Eastside question: '…9 months at $0.30 an hour?' is rejected", () => {
    const ids = ["prog-eastside-culinary", "prog-cashout-crew"];
    const input = toAriInput(seedComparison(ids), seedProjection(ids));
    const n = input.longView!.paths.find((p) => p.id === "prog-eastside-culinary")!.zeroPayMonths;
    const q = `Does Eastside Culinary Collective pay ${n} months at $0.30 an hour?`;
    expect(checkAriAnswer(raw((a) => (a.questions = [q, "When does pay start?"]), input), input).ok).toBe(false);
  });

  it.each([
    ["path line", (a: AriAnswer) => (a.paths[i].longView = "It has 6 months at $0.90 an hour.")],
    ["path line", (a: AriAnswer) => (a.paths[i].longView = "It has 6 months at $0,90 a day.")],
    ["tradeoff", (a: AriAnswer) => (a.tradeoff = "Peer Support Specialist Scholarship has 6 months at $0.90 an hour.")],
  ] as [string, (a: AriAnswer) => void][])("36. main's hole: a '$0.xx' amount in a %s is rejected", (_l, edit) => {
    expect(checkAriAnswer(raw(edit), demo).ok).toBe(false);
  });

  it("37. guards: '$0' at the end of a sentence, and 'no $0 months', still pass", () => {
    expect(checkAriAnswer(raw((a) => (a.paths[i].longView = "It has 6 months at $0.")), demo).ok).toBe(true);
    expect(checkAriAnswer(raw((a) => (a.paths[i].longView = "It has 6 months at $0, then pays.")), demo).ok).toBe(true);
    const aide = demo.programs.findIndex((p) => p.id === "prog-night-aide");
    expect(checkAriAnswer(raw((a) => (a.paths[aide].longView = "It has no $0 months.")), demo).ok).toBe(true);
  });
});

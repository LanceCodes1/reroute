import { afterEach, describe, it, expect, vi } from "vitest";
import { checkAriAnswer, countSentences, sentenceOverrun, type AriAnswer } from "@/lib/ari/checkAriAnswer";
import { askAri, type AriClient } from "@/lib/ari/askAri";
import { ARI_SYSTEM_PROMPT } from "@/lib/ari/prompt";
import { toAriInput } from "@/lib/ari/ariInput";
import { HIDDEN_PAIR_IDS, TRIO_IDS, seedComparison } from "./ariFixtures";

// U15: fewer too_many_sentences fallbacks without loosening any fact check.
// - The sentence LIMIT counts "a.m.", "p.m.", "hrs.", "e.g.", "i.e.", "approx.", "vs." as part of a sentence when the
//   next word starts lowercase or with a digit. The fact checks keep their own sentence splitting, unchanged.
// - The backup log names the field that ran long and the counts, never the text.
const trio = toAriInput(seedComparison(TRIO_IDS));
const line = (id: string, longView: string) => ({ id, longView, stops: "See the chart.", effort: "Ask about hours." });

function validAnswer(): AriAnswer {
  return {
    summary: "CashOut Crew pays the most per hour, and Big Rig Academy pays no cash. Gold Coast Solar Fellowship shows 8 of 10.",
    paths: [
      line("prog-cashout-crew", "CashOut Crew pays $22–$28/hr, and 2 of 11 got a job."),
      line("prog-gold-coast-solar", "Gold Coast Solar Fellowship pays $25/hr, and 8 of 10 got a job."),
      line("prog-big-rig-academy", "Big Rig Academy pays no cash, and 6 of 7 got a job."),
    ],
    tradeoff: "Each one trades cash now against where it led.",
    questions: ["When does the first payment arrive?", "What job help comes after the program?"],
  };
}
const raw = (edit: (a: AriAnswer) => void = () => {}) => {
  const a = validAnswer();
  edit(a);
  return JSON.stringify(a);
};

describe("countSentences: abbreviations don't end a sentence", () => {
  it.each([
    ["Overnight shifts run 10 p.m. to 6 a.m. five nights a week.", 1],
    ["About 40 hrs. a week for 12 weeks.", 1],
    ["It pays $22.50 an hour.", 1],
    ["Bring an ID, e.g. a state card.", 1],
    ["Shifts end at 6 a.m.", 1],
    ["It pays more. It stops earlier.", 2],
    ["It ends at 6 a.m. Then pay starts.", 2], // an abbreviation followed by a capital still ends the sentence
    ["One thing. Two things. Three things.", 3],
    ["", 0],
  ] as const)("1. %j → %i", (text, n) => {
    expect(countSentences(text)).toBe(n);
  });
});

describe("checkAriAnswer: sentence limits use the new count; real overruns still fail", () => {
  it("2. an effort line with 'a.m.' inside one sentence passes", () => {
    const r = checkAriAnswer(raw((a) => (a.paths[1].effort = "Heavy, with shifts ending in the a.m. on most days.")), trio);
    expect(r.ok).toBe(true);
  });

  it("3. a real 4-sentence summary is still rejected (U34: limit 3)", () => {
    const r = checkAriAnswer(raw((a) => (a.summary = "CashOut Crew pays the most per hour. Big Rig Academy pays no cash. Look at both. Ask each one.")), trio);
    expect(r).toEqual({ ok: false, reason: "too_many_sentences" });
  });

  it("4. a real 2-sentence stops line is still rejected", () => {
    const r = checkAriAnswer(raw((a) => (a.paths[0].stops = "Some left early. Others stayed.")), trio);
    expect(r).toEqual({ ok: false, reason: "too_many_sentences" });
  });
});

describe("sentenceOverrun: which field ran long, never the text", () => {
  it("5. names the first field over its limit with the counts", () => {
    // U34 (Lance approved Dec 7): summary limit 2 → 3, so 4 sentences.
    expect(sentenceOverrun(raw((a) => (a.summary = "One thing. Two things. Three things. Four things.")))).toBe("summary: 4 > 3");
    expect(sentenceOverrun(raw((a) => (a.paths[1].effort = "It is heavy. It is long.")))).toBe("paths[1].effort: 2 > 1");
    // U33c (Lance approved Dec 7): longView limit 2 → 3, so 4 sentences.
    expect(sentenceOverrun(raw((a) => (a.paths[2].longView = "One thing. Two things. Three things. Four things.")))).toBe("paths[2].longView: 4 > 3");
    // U28 (Lance approved Dec 6): tradeoff limit 2 → 3, so 4 sentences.
    expect(sentenceOverrun(raw((a) => (a.tradeoff = "One thing. Two things. Three things. Four things.")))).toBe("tradeoff: 4 > 3");
  });

  it("6. null when every field is within its limit, or the reply isn't a usable answer", () => {
    expect(sentenceOverrun(raw())).toBeNull();
    expect(sentenceOverrun(raw((a) => (a.paths[1].effort = "Shifts run 10 p.m. to 6 a.m.")))).toBeNull();
    expect(sentenceOverrun("not json")).toBeNull();
    expect(sentenceOverrun(JSON.stringify({ summary: 3 }))).toBeNull();
  });

  it("7. never includes any of the answer's words", () => {
    const out = sentenceOverrun(raw((a) => (a.summary = "Zebrafish swim. Octopus hide. Narwhals sing. Crabs walk.")));
    expect(out).toBe("summary: 4 > 3");
    expect(out!.toLowerCase()).not.toMatch(/zebrafish|octopus|narwhal/);
  });
});

describe("askAri: the backup log carries the field and counts", () => {
  afterEach(() => vi.restoreAllMocks());

  const clientReturning = (reply: string): AriClient => ({ complete: async () => reply });

  it("8. too_many_sentences logs '(field: count > max)' and no answer text", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    // U33 (Lance OK): Ari no longer writes effort (the server fills it), so the overrun is in Ari's longView instead.
    // PR #58 (Lance OK): 1–2 over is now kept as a safe draft, so this uses 3 over (6 > 3) to still reach the backup.
    const reply = raw((a) => (a.paths[1].longView = "Zebrafish swim daily. Octopus hide nightly. Crabs walk sideways. Eels glide. Seals bark. Gulls cry."));
    const r = await askAri(trio, "", clientReturning(reply));
    expect(r.source).toBe("backup");
    expect(warn).toHaveBeenCalledWith("[ari] backup answer: too_many_sentences (paths[1].longView: 6 > 3)");
    for (const call of warn.mock.calls) expect(String(call[0]).toLowerCase()).not.toMatch(/zebrafish|octopus/);
  });

  it("9. other reasons log exactly as before", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    await askAri(trio, "", clientReturning("not json"));
    expect(warn).toHaveBeenCalledWith("[ari] backup answer: invalid_json");
  });
});

describe("prompt: one line on sentence limits and abbreviations", () => {
  it("10. tells Ari to keep each field within its limit and write am, pm and hrs without periods", () => {
    expect(ARI_SYSTEM_PROMPT).toContain("Keep each field within its sentence limit");
    expect(ARI_SYSTEM_PROMPT).toContain("Write am, pm and hrs without periods");
  });
});

// Round 2 (review of PR #32, Lance's choice): the hidden-outcome check in summary and tradeoff uses the same
// abbreviation-aware split as the length counter (stricter only); an abbreviation continues a sentence only when the
// next word starts lowercase; sentenceOverrun checks fields in the guard's order.
describe("round 2: abbreviations can't split a hidden program's name from an outcome pair", () => {
  const hiddenPair = toAriInput(seedComparison(HIDDEN_PAIR_IDS));
  const hiddenRaw = (edit: (a: AriAnswer) => void) => {
    const a: AriAnswer = {
      summary: "Here is how they line up.",
      paths: hiddenPair.programs.map((p) => ({ id: p.id, longView: `${p.name} is one option.`, stops: "See the chart.", effort: "Ask about hours." })),
      tradeoff: "Each one trades cash now against where it led.",
      questions: ["When does pay start?", "What help comes after?"],
    };
    edit(a);
    return JSON.stringify(a);
  };

  it.each([
    "Next Level Tech has classes in the p.m. and 8 of 10 got a job. Gold Coast Solar Fellowship pays more.",
    "Next Level Tech has classes in the p.m. 8 of 10 got a job. Gold Coast Solar Fellowship pays more.",
    "Next Level Tech has classes in the p.m. and 8 of 10 got a job.",
  ])("11. summary %j → hidden_outcome", (summary) => {
    expect(checkAriAnswer(hiddenRaw((a) => (a.summary = summary)), hiddenPair)).toEqual({ ok: false, reason: "hidden_outcome" });
  });

  it("12. the same leak in the tradeoff → hidden_outcome", () => {
    const r = checkAriAnswer(hiddenRaw((a) => (a.tradeoff = "Next Level Tech runs in the a.m. and 8 of 10 got a job.")), hiddenPair);
    expect(r).toEqual({ ok: false, reason: "hidden_outcome" });
  });

  it("13. guard: the hidden program named in one sentence and a visible program's real outcome in another still passes", () => {
    expect(
      checkAriAnswer(hiddenRaw((a) => (a.summary = "Next Level Tech has evening classes. Gold Coast Solar Fellowship shows 8 of 10.")), hiddenPair).ok,
    ).toBe(true);
    // A capital after "p.m." starts a new sentence, so this is the same honest two-sentence shape.
    expect(
      checkAriAnswer(hiddenRaw((a) => (a.summary = "Next Level Tech has classes in the p.m. Gold Coast Solar Fellowship shows 8 of 10.")), hiddenPair).ok,
    ).toBe(true);
  });
});

describe("round 2: lows", () => {
  it("14. an abbreviation followed by a digit ends the sentence; lowercase still continues it", () => {
    expect(countSentences("Shifts end at 6 p.m. 2 of 11 left early.")).toBe(2);
    expect(countSentences("Overnight shifts run 10 p.m. to 6 a.m. five nights a week.")).toBe(1);
    expect(countSentences("About 40 hrs. a week for 12 weeks.")).toBe(1);
  });

  it("15. sentenceOverrun checks fields in the guard's order (summary, tradeoff, then paths)", () => {
    const both = raw((a) => {
      a.tradeoff = "One thing. Two things. Three things. Four things."; // U28: limit 3, so 4 sentences
      a.paths[0].effort = "It is heavy. It is long.";
    });
    expect(sentenceOverrun(both)).toBe("tradeoff: 4 > 3");
  });
});

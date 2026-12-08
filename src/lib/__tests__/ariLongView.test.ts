// U33c (Dec 7, 2026, Lance approved): longView allows up to 3 sentences (was 2); the prompt still asks for one,
// two at most. Reason: the curfew backup in the U33c live run was "too_many_sentences (paths[0].longView: 3 > 2)".
// "fits" and every other check are unchanged.
import { describe, expect, it } from "vitest";
import { checkAriAnswer, sentenceOverrun, type AriAnswer } from "@/lib/ari/checkAriAnswer";
import { correctionNote } from "@/lib/ari/correctionNote";
import { ARI_SYSTEM_PROMPT } from "@/lib/ari/prompt";
import { toAriInput } from "@/lib/ari/ariInput";
import { DEMO_IDS, seedComparison, seedProjection } from "./ariFixtures";

const demo = toAriInput(seedComparison(DEMO_IDS), seedProjection(DEMO_IDS));
const raw = (edit: (a: AriAnswer) => void) => {
  const a: AriAnswer = {
    summary: "Here is how the paths line up.",
    paths: demo.programs.map((p) => ({ id: p.id, longView: `${p.name} is one option.`, stops: "See the chart.", effort: "Ask about hours." })),
    tradeoff: "Each path trades cash now against pay later.",
    questions: ["When does pay start?", "What help comes after?"],
  };
  edit(a);
  return JSON.stringify(a);
};
const THREE = "This path pays soon. The hours are long. Ask about the schedule.";
const FOUR = `${THREE} Ask about the record check too.`;
const tooLong = { ok: false, reason: "too_many_sentences" };

describe("longView up to 3 sentences", () => {
  it("a 3-sentence longView passes", () => {
    expect(checkAriAnswer(raw((a) => (a.paths[0].longView = THREE)), demo).ok).toBe(true);
    expect(sentenceOverrun(raw((a) => (a.paths[0].longView = THREE)))).toBeNull();
  });
  it("a 4-sentence longView is rejected; the log and the retry note say 4 > 3", () => {
    const four = raw((a) => (a.paths[0].longView = FOUR));
    expect(checkAriAnswer(four, demo)).toEqual(tooLong);
    expect(sentenceOverrun(four)).toBe("paths[0].longView: 4 > 3");
    expect(correctionNote("too_many_sentences", four, demo)).toBe("Your long view for CashOut Crew had 4 sentences; the limit is 3.");
  });
  it("every other limit is unchanged: summary 3, tradeoff 3, stops 1, effort 1", () => {
    expect(checkAriAnswer(raw((a) => (a.summary = FOUR)), demo)).toEqual(tooLong);
    expect(checkAriAnswer(raw((a) => (a.tradeoff = FOUR)), demo)).toEqual(tooLong);
    expect(checkAriAnswer(raw((a) => (a.paths[0].stops = "Some left. Some stayed.")), demo)).toEqual(tooLong);
    expect(checkAriAnswer(raw((a) => (a.paths[0].effort = "It is heavy. It is long.")), demo)).toEqual(tooLong);
  });
  it("'fits' is still rejected in a longView", () => {
    expect(checkAriAnswer(raw((a) => (a.paths[0].longView = "This fits a person who can wait.")), demo)).toEqual({ ok: false, reason: "says_fits" });
  });
  it("the prompt still asks for one sentence, two at most", () => {
    expect(ARI_SYSTEM_PROMPT).toMatch(/Aim for one sentence; two at most/);
    expect(ARI_SYSTEM_PROMPT).toContain('"longView": at most 2 sentences');
  });
});

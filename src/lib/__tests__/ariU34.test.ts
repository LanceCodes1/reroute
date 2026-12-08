// U34 (Dec 7, 2026, Lance approved): Ari reliability.
// 1. Length rule only: the summary allows up to 3 sentences (was 2); the prompt still asks for 2. No fact check moves.
//    Reason: Vercel log 8:53 PM, "retry: too_many_sentences (summary: 3 > 2) → backup: bad_shape".
// 2. bad_shape gets a specific code (field and counts, never answer text), and the retry note says what was wrong.
import { afterEach, describe, expect, it, vi } from "vitest";
import { askAri, type AriClient } from "@/lib/ari/askAri";
import { checkAriAnswer, sentenceOverrun, shapeProblem, type AriAnswer } from "@/lib/ari/checkAriAnswer";
import { correctionNote } from "@/lib/ari/correctionNote";
import { ARI_SYSTEM_PROMPT } from "@/lib/ari/prompt";
import { toAriInput, type AriInput } from "@/lib/ari/ariInput";
import { DEMO_IDS, seedComparison, seedProjection } from "./ariFixtures";

const demo = toAriInput(seedComparison(DEMO_IDS), seedProjection(DEMO_IDS));

function answer(input: AriInput = demo): AriAnswer {
  return {
    summary: "Here is how the paths line up.",
    paths: input.programs.map((p) => ({ id: p.id, longView: `${p.name} is one option.`, stops: "See the chart.", effort: "Ask about hours." })),
    tradeoff: "Each path trades cash now against pay later.",
    questions: ["When does pay start?", "What help comes after?"],
  };
}
const raw = (edit: (a: Record<string, unknown> & AriAnswer) => void) => {
  const a = answer() as Record<string, unknown> & AriAnswer;
  edit(a);
  return JSON.stringify(a);
};
const THREE = "Here is how the paths line up. Some pay from the start. Others take longer.";
const FOUR = `${THREE} Ask each program.`;
const tooLong = { ok: false, reason: "too_many_sentences" };

describe("U34 change 1: summary up to 3 sentences; nothing else moves", () => {
  it("a 3-sentence summary passes", () => {
    expect(checkAriAnswer(raw((a) => (a.summary = THREE)), demo).ok).toBe(true);
    expect(sentenceOverrun(raw((a) => (a.summary = THREE)))).toBeNull();
  });
  it("a 4-sentence summary is rejected, and the log says 4 > 3", () => {
    expect(checkAriAnswer(raw((a) => (a.summary = FOUR)), demo)).toEqual(tooLong);
    expect(sentenceOverrun(raw((a) => (a.summary = FOUR)))).toBe("summary: 4 > 3");
  });
  it("other limits are unchanged: longView 3 (U33c), tradeoff 3, stops 1, effort 1", () => {
    expect(checkAriAnswer(raw((a) => (a.paths[0].longView = FOUR)), demo)).toEqual(tooLong);
    expect(checkAriAnswer(raw((a) => (a.tradeoff = FOUR)), demo)).toEqual(tooLong);
    expect(checkAriAnswer(raw((a) => (a.paths[0].stops = "Some left. Some stayed.")), demo)).toEqual(tooLong);
    expect(checkAriAnswer(raw((a) => (a.paths[0].effort = "It is heavy. It is long.")), demo)).toEqual(tooLong);
  });
  it("the prompt still asks for 2 summary sentences", () => {
    expect(ARI_SYSTEM_PROMPT).toContain('"summary": at most 2 sentences');
  });
});

describe("U34 change 2: shapeProblem names what was wrong, never the text", () => {
  it.each([
    ["not an object", "[]", "not_object"],
    ["missing field", JSON.stringify({ ...answer(), tradeoff: undefined }), "missing: tradeoff"],
    ["extra field (counted, never named)", raw((a) => (a.zebrafish = "x")), "extra keys: 1"],
    ["summary not text", raw((a) => ((a as Record<string, unknown>).summary = 3)), "type: summary"],
    ["paths not a list", raw((a) => ((a as Record<string, unknown>).paths = "x")), "type: paths"],
    ["one question", raw((a) => (a.questions = ["Zebrafish?"])), "questions: 1 < 2"],
    ["four questions", raw((a) => (a.questions = ["A?", "B?", "C?", "Zebrafish?"])), "questions: 4 > 3"],
    ["a question not text", raw((a) => ((a as Record<string, unknown>).questions = ["A?", 7])), "type: questions"],
    ["a path not filled by the server (unknown id)", raw((a) => (a.paths[1] = { id: "zebrafish", longView: "x" } as never)), "paths[1]: missing effort, stops"],
    ["a path field not text", raw((a) => ((a.paths[0] as unknown as Record<string, unknown>).longView = 5)), "paths[0]: type longView"],
  ])("%s", (_name, text, code) => {
    expect(checkAriAnswer(text, demo)).toEqual({ ok: false, reason: "bad_shape" });
    expect(shapeProblem(text)).toBe(code);
  });
  it("null for a well-shaped answer or text that isn't JSON", () => {
    expect(shapeProblem(raw(() => {}))).toBeNull();
    expect(shapeProblem("not json")).toBeNull();
  });
  it("the backup log carries the code and no answer words", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const four = raw((a) => (a.questions = ["Zebrafish one?", "B?", "C?", "D?"]));
    const client: AriClient = { complete: async () => four };
    const r = await askAri(demo, "", client);
    expect(r.source).toBe("backup");
    const logged = warn.mock.calls.map((c) => String(c[0]));
    expect(logged).toEqual([
      "[ari] retry: bad_shape (questions: 4 > 3) → backup: bad_shape (questions: 4 > 3)",
      "[ari] backup answer: bad_shape (questions: 4 > 3)",
    ]);
    expect(logged.join(" ").toLowerCase()).not.toContain("zebrafish");
  });
  it("the retry note says what was wrong, with counts only", () => {
    expect(correctionNote("bad_shape", raw((a) => (a.questions = ["A?", "B?", "C?", "Zebrafish?"])), demo)).toBe(
      "Your last reply had 4 questions; write 2 or 3.",
    );
    expect(correctionNote("bad_shape", raw((a) => (a.questions = ["Zebrafish?"])), demo)).toBe("Your last reply had 1 question; write 2 or 3.");
    expect(correctionNote("bad_shape", raw((a) => (a.paths[1] = { id: "zebrafish", longView: "x" } as never)), demo)).toBe(
      "Your paths did not match the programs. Give one path per program id, in the same order as the comparison.",
    );
    expect(correctionNote("bad_shape", "[]", demo)).toBe(
      "Your last reply did not have the required fields. Fill summary, paths, tradeoff and questions as described.",
    );
  });
  afterEach(() => vi.restoreAllMocks());
});

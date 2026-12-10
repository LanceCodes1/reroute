// Ari reliability (Lance, Dec 9). Two production backups on Dec 9 were Ari's own checks rejecting drafts:
// 17:04 "too_many_sentences (tradeoff: 5 > 3)" and 17:14 "misplaced_amount". These tests use a stand-in for Claude
// (no real calls) and never log answer text. No limit is loosened: the strict check and the 2-over slack are unchanged.
import { afterEach, describe, expect, it, vi } from "vitest";
import { askAri, type AriClient } from "@/lib/ari/askAri";
import { checkAriAnswer, misplacedDetail, safeLongDraft, type AriAnswer } from "@/lib/ari/checkAriAnswer";
import { toAriInput } from "@/lib/ari/ariInput";
import { withServerLines } from "@/lib/ari/serverLines";
import { TRIO_IDS, seedComparison, seedProjection } from "./ariFixtures";

const trio = toAriInput(seedComparison(TRIO_IDS));
const line = (id: string, longView: string) => ({ id, longView, stops: "See the chart.", effort: "Ask about hours." });
function valid(): AriAnswer {
  return {
    summary: "CashOut Crew pays the most per hour, and Big Rig Academy pays no cash.",
    paths: [
      line("prog-cashout-crew", "CashOut Crew pays $22–$28/hr, and 2 of 11 got a job."),
      line("prog-gold-coast-solar", "Gold Coast Solar Fellowship pays $25/hr, and 8 of 10 got a job."),
      line("prog-big-rig-academy", "Big Rig Academy pays no cash, and 6 of 7 got a job."),
    ],
    tradeoff: "Each one trades cash now against where it led.",
    questions: ["When does the first payment arrive?", "What job help comes after the program?"],
  };
}
const draft = (change: (a: AriAnswer) => void) => {
  const a = valid();
  change(a);
  return JSON.stringify(a);
};
const filler = (n: number) => Array.from({ length: n }, (_, i) => `Zebrafish line ${["alpha", "bravo", "charlie", "delta", "echo", "foxtrot"][i]}.`).join(" ");
const LONG_BY_2 = draft((a) => (a.tradeoff = filler(5))); // tradeoff: 5 > 3, nothing else wrong
const LONG_BY_3 = draft((a) => (a.tradeoff = filler(6)));
const FITS = draft((a) => (a.summary = "Gold Coast Solar Fellowship fits you.")); // fails a different check
// Too long AND an amount in the wrong path's line: not "only length".
const LONG_AND_MISPLACED = draft((a) => {
  a.tradeoff = filler(5);
  a.paths[0].longView = "CashOut Crew pays $25/hr."; // $25/hr is Gold Coast's pay
});
const shown = (raw: string) => JSON.parse(withServerLines(raw, trio));

function scripted(...replies: string[]) {
  let n = 0;
  const client: AriClient = { complete: async () => replies[Math.min(n++, replies.length - 1)] };
  return { client, calls: () => n };
}
const warnings = () => vi.spyOn(console, "warn").mockImplementation(() => {});
const logged = (spy: ReturnType<typeof warnings>) => spy.mock.calls.map((c) => String(c[0]));

afterEach(() => vi.restoreAllMocks());

describe("17:04 too_many_sentences (tradeoff: 5 > 3): why the long draft wasn't kept", () => {
  it("1. the limits are as before: 5 > 3 is exactly 2 over and kept; 6 is 3 over and not (no off-by-one)", () => {
    expect(checkAriAnswer(LONG_BY_2, trio)).toEqual({ ok: false, reason: "too_many_sentences" });
    expect(safeLongDraft(LONG_BY_2, trio)).not.toBeNull();
    expect(safeLongDraft(LONG_BY_3, trio)).toBeNull();
  });

  it("2. cause (a): the first draft failed another check and the RETRY was 2 over and otherwise clean → today the backup", async () => {
    const spy = warnings();
    const r = await askAri(trio, "", scripted(FITS, LONG_BY_2).client);
    // Lance's Dec 7 rule: keep a draft whose only problem is length (at most 2 over). The retry is such a draft.
    expect(r.source).toBe("ari");
    expect(r.answer).toEqual(shown(LONG_BY_2));
    expect(logged(spy)).toEqual(["[ari] retry: says_fits → kept_long_draft: retry too_many_sentences (tradeoff: 5 > 3)"]);
  });

  it("3. cause (b): a draft that is 2 over AND has another problem is not 'only length' → the backup is right; the log now names both", async () => {
    expect(safeLongDraft(LONG_AND_MISPLACED, trio)).toBeNull();
    const spy = warnings();
    const r = await askAri(trio, "", scripted(LONG_AND_MISPLACED, LONG_AND_MISPLACED).client);
    expect(r.source).toBe("backup");
    const lines = logged(spy);
    expect(lines[0]).toBe(
      "[ari] retry: too_many_sentences (tradeoff: 5 > 3; also misplaced_amount) → backup: too_many_sentences (tradeoff: 5 > 3; also misplaced_amount)",
    );
  });

  it("4. unchanged: 3 over on both tries → the backup; a kept FIRST draft still wins over a long retry", async () => {
    warnings();
    expect((await askAri(trio, "", scripted(FITS, LONG_BY_3).client)).source).toBe("backup");
    const LONG_SUMMARY = draft((a) => (a.summary = filler(5)));
    const r = await askAri(trio, "", scripted(LONG_SUMMARY, LONG_BY_2).client);
    expect(r.answer).toEqual(shown(LONG_SUMMARY));
  });

  it("5. logs never carry answer text", async () => {
    const spy = warnings();
    await askAri(trio, "", scripted(FITS, LONG_BY_2).client);
    await askAri(trio, "", scripted(LONG_AND_MISPLACED, LONG_AND_MISPLACED).client);
    for (const l of logged(spy)) expect(l).not.toMatch(/Zebrafish|CashOut|Gold Coast|\$/);
  });
});

// 17:14 misplaced_amount: what the check catches (not changed here). Two example drafts that trip it.
describe("misplaced_amount: a dollar amount or a pay-timing phrase put on the wrong path", () => {
  const withLongView = toAriInput(seedComparison(TRIO_IDS), seedProjection(TRIO_IDS));

  it("6. example 1: one program's pay written in another program's line", () => {
    const wrongLine = draft((a) => (a.paths[0].longView = "CashOut Crew pays $25/hr while you train."));
    expect(checkAriAnswer(wrongLine, trio)).toEqual({ ok: false, reason: "misplaced_amount" });
  });

  it("7. example 2: 'pays from Month 1' said about a path that has months at $0", () => {
    const wrongTiming = draft((a) => (a.tradeoff = "Big Rig Academy pays from Month 1, so there is no wait."));
    expect(checkAriAnswer(wrongTiming, withLongView)).toEqual({ ok: false, reason: "misplaced_amount" });
  });
});

// Lance, Dec 9 (approved next step): the misplaced_amount log line names the field and the kind, never any text.
describe("misplaced_amount log detail: field and kind only", () => {
  const withLongView = toAriInput(seedComparison(TRIO_IDS), seedProjection(TRIO_IDS));
  const AMOUNT_IN_LINE = draft((a) => (a.paths[0].longView = "CashOut Crew pays $25/hr while you train."));
  const TIMING_IN_TRADEOFF = draft((a) => (a.tradeoff = "Big Rig Academy pays from Month 1, so there is no wait."));
  const TIMING_IN_LINE = draft((a) => (a.paths[2].longView = "Big Rig Academy pays from Month 1."));
  const AMOUNT_IN_QUESTION = draft((a) => (a.questions = ["When does the first payment arrive?", "Does Big Rig Academy pay $25/hr after week two?"]));
  const AMOUNT_IN_TRADEOFF = draft((a) => (a.tradeoff = "Gold Coast Solar Fellowship pays $22–$28/hr."));

  it("8. names the field and whether it was an amount or a pay-timing phrase", () => {
    expect(misplacedDetail(AMOUNT_IN_LINE, trio)).toBe("paths[0].longView: amount");
    expect(misplacedDetail(TIMING_IN_TRADEOFF, withLongView)).toBe("tradeoff: timing");
    expect(misplacedDetail(TIMING_IN_LINE, withLongView)).toBe("paths[2].longView: timing");
    expect(misplacedDetail(AMOUNT_IN_QUESTION, trio)).toBe("questions[1]: amount");
    expect(misplacedDetail(AMOUNT_IN_TRADEOFF, trio)).toBe("tradeoff: amount");
    expect(misplacedDetail(JSON.stringify(valid()), trio)).toBeNull();
  });

  it("9. the check's answer is unchanged: the same drafts are rejected for misplaced_amount, the same good draft passes", () => {
    for (const [raw, input] of [[AMOUNT_IN_LINE, trio], [TIMING_IN_TRADEOFF, withLongView], [TIMING_IN_LINE, withLongView], [AMOUNT_IN_QUESTION, trio], [AMOUNT_IN_TRADEOFF, trio]] as const) {
      expect(checkAriAnswer(raw, input)).toEqual({ ok: false, reason: "misplaced_amount" });
    }
    expect(checkAriAnswer(JSON.stringify(valid()), trio).ok).toBe(true);
  });

  it("10. askAri logs it with the detail and no text", async () => {
    const spy = warnings();
    const r = await askAri(trio, "", scripted(AMOUNT_IN_LINE, AMOUNT_IN_LINE).client);
    expect(r.source).toBe("backup");
    expect(logged(spy)).toEqual([
      "[ari] retry: misplaced_amount (paths[0].longView: amount) → backup: misplaced_amount (paths[0].longView: amount)",
      "[ari] backup answer: misplaced_amount (paths[0].longView: amount)",
    ]);
    for (const l of logged(spy)) expect(l).not.toMatch(/CashOut|Gold Coast|Big Rig|\$/);
  });
});

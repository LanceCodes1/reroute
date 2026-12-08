// PR #58 (Dec 7, 2026, Lance approved): a draft whose ONLY problem is length, at most 2 sentences over in any
// field, is kept as a safe draft. Ari still retries once; if the retry passes it is shown, and if the retry
// fails for any reason (including timeout) the safe draft is shown as Ari's take instead of the backup.
// The safe draft must pass every other check in full. Logs carry a reason code ("kept_long_draft"), never text.
import { afterEach, describe, expect, it, vi } from "vitest";
import { askAri, ARI_TIMEOUT_MS, type AriClient } from "@/lib/ari/askAri";
import { checkAriAnswer, safeLongDraft, type AriAnswer } from "@/lib/ari/checkAriAnswer";
import { toAriInput } from "@/lib/ari/ariInput";
import { withServerLines } from "@/lib/ari/serverLines";
import { TRIO_IDS, seedComparison } from "./ariFixtures";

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
// Filler with no number words (the number check would reject "two", "five").
const sentences = (n: number, word = "Zebrafish") => Array.from({ length: n }, (_, i) => `${word} line ${["alpha", "bravo", "charlie", "delta", "echo", "foxtrot"][i]}.`).join(" ");
// Tradeoff limit is 3: 4 is one over, 5 is two over, 6 is three over.
const LONG_BY_1 = draft((a) => (a.tradeoff = sentences(4)));
const LONG_BY_2 = draft((a) => (a.tradeoff = sentences(5)));
const LONG_BY_3 = draft((a) => (a.tradeoff = sentences(6)));
const FITS = draft((a) => (a.summary = "Gold Coast Solar Fellowship fits you."));
const GOOD = JSON.stringify(valid());
// What askAri shows: the draft with the server's stops and effort lines filled in.
const shown = (raw: string) => JSON.parse(withServerLines(raw, trio));

function scripted(...replies: (string | (() => Promise<string>))[]) {
  let n = 0;
  const client: AriClient = {
    complete: async () => {
      const r = replies[Math.min(n++, replies.length - 1)];
      return typeof r === "string" ? r : r();
    },
  };
  return { client, calls: () => n };
}
const never = () => new Promise<string>(() => {});
const warnings = () => vi.spyOn(console, "warn").mockImplementation(() => {});
const logged = (spy: ReturnType<typeof warnings>) => spy.mock.calls.map((c) => String(c[0]));

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("safeLongDraft: only length, at most 2 over, every other check passes", () => {
  it("1 or 2 sentences over → kept; 3 over → not", () => {
    expect(safeLongDraft(LONG_BY_1, trio)).toEqual(JSON.parse(LONG_BY_1));
    expect(safeLongDraft(LONG_BY_2, trio)).toEqual(JSON.parse(LONG_BY_2));
    expect(safeLongDraft(LONG_BY_3, trio)).toBeNull();
  });
  it("2 over in two fields at once is still kept (each field within 2 over)", () => {
    const two = draft((a) => {
      a.tradeoff = sentences(5);
      a.summary = sentences(5, "Octopus");
    });
    expect(safeLongDraft(two, trio)).not.toBeNull();
  });
  it("a passing draft or a non-length failure is not a 'long draft'", () => {
    expect(safeLongDraft(GOOD, trio)).toBeNull();
    expect(safeLongDraft(FITS, trio)).toBeNull();
    expect(safeLongDraft("not json", trio)).toBeNull();
  });
  it.each([
    ["says_fits", (a: AriAnswer) => (a.summary = "Gold Coast Solar Fellowship fits you.")],
    ["unknown_number", (a: AriAnswer) => (a.paths[1].longView = "Gold Coast Solar Fellowship pays $99/hr.")],
    ["unknown_pair", (a: AriAnswer) => (a.paths[1].longView = "Gold Coast Solar Fellowship: 9 of 10 got a job.")],
    ["banned_word", (a: AriAnswer) => (a.summary = "CashOut Crew is the best.")],
    ["misplaced_amount", (a: AriAnswer) => (a.paths[0].longView = "CashOut Crew pays $25/hr.")],
  ])("too long AND %s → not kept (every other check runs in full)", (reason, other) => {
    const both = draft((a) => {
      a.tradeoff = sentences(4);
      other(a);
    });
    expect(checkAriAnswer(both, trio)).toEqual({ ok: false, reason: "too_many_sentences" });
    expect(safeLongDraft(both, trio)).toBeNull();
  });
  it("the strict check is unchanged: a 1-over draft is still rejected", () => {
    expect(checkAriAnswer(LONG_BY_1, trio)).toEqual({ ok: false, reason: "too_many_sentences" });
  });
});

describe("askAri keeps the safe draft when the retry fails", () => {
  it("retry passes → the retry is shown", async () => {
    const warn = warnings();
    const { client, calls } = scripted(LONG_BY_1, GOOD);
    const r = await askAri(trio, "", client);
    expect(r).toEqual({ source: "ari", answer: shown(GOOD) });
    expect(calls()).toBe(2);
    expect(logged(warn)).toEqual(["[ari] retry: too_many_sentences (tradeoff: 4 > 3) → ok"]);
  });
  it("retry fails a check → the safe draft is Ari's take, logged as kept_long_draft", async () => {
    const warn = warnings();
    const { client, calls } = scripted(LONG_BY_1, FITS);
    const r = await askAri(trio, "", client);
    expect(r).toEqual({ source: "ari", answer: shown(LONG_BY_1) });
    expect(calls()).toBe(2);
    expect(logged(warn)).toEqual(["[ari] retry: too_many_sentences (tradeoff: 4 > 3) → kept_long_draft: says_fits"]);
  });
  it("retry times out → the safe draft, at the budget", async () => {
    vi.useFakeTimers();
    const warn = warnings();
    const { client } = scripted(LONG_BY_2, never);
    const p = askAri(trio, "", client);
    await vi.advanceTimersByTimeAsync(ARI_TIMEOUT_MS);
    expect(await p).toEqual({ source: "ari", answer: shown(LONG_BY_2) });
    expect(logged(warn)).toEqual(["[ari] retry: too_many_sentences (tradeoff: 5 > 3) → kept_long_draft: timeout"]);
  });
  it("no time left to retry → the safe draft, with no second call", async () => {
    vi.useFakeTimers();
    const warn = warnings();
    const late = () => new Promise<string>((resolve) => setTimeout(() => resolve(LONG_BY_1), 15_000));
    const { client, calls } = scripted(late);
    const p = askAri(trio, "", client);
    await vi.advanceTimersByTimeAsync(15_000);
    expect(await p).toEqual({ source: "ari", answer: shown(LONG_BY_1) });
    expect(calls()).toBe(1);
    expect(logged(warn)).toEqual(["[ari] kept_long_draft: too_many_sentences (tradeoff: 4 > 3); no time to retry"]);
  });
  it("retry throws → the safe draft", async () => {
    const warn = warnings();
    const { client } = scripted(LONG_BY_1, () => Promise.reject(new TypeError("boom")));
    const r = await askAri(trio, "", client);
    expect(r).toEqual({ source: "ari", answer: shown(LONG_BY_1) });
    expect(logged(warn)).toEqual(["[ari] retry: too_many_sentences (tradeoff: 4 > 3) → kept_long_draft: error:TypeError"]);
  });
  it("3 over, or too long plus another problem → the backup, as before", async () => {
    warnings();
    expect((await askAri(trio, "", scripted(LONG_BY_3, FITS).client)).source).toBe("backup");
    const both = draft((a) => {
      a.tradeoff = sentences(4);
      a.summary = "Gold Coast Solar Fellowship fits you.";
    });
    expect((await askAri(trio, "", scripted(both, FITS).client)).source).toBe("backup");
  });
  it("a first draft that fails something else → the backup, as before", async () => {
    warnings();
    expect((await askAri(trio, "", scripted(FITS, FITS).client)).source).toBe("backup");
  });
  it("logs never carry answer text", async () => {
    const warn = warnings();
    await askAri(trio, "", scripted(LONG_BY_1, FITS).client);
    for (const m of logged(warn)) expect(m.toLowerCase()).not.toMatch(/zebrafish|gold coast|fits you/);
  });
});

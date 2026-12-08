import { afterEach, describe, it, expect, vi } from "vitest";
import { askAri, ARI_TIMEOUT_MS, ARI_RETRY_MIN_MS, type AriClient, type AriRequest } from "@/lib/ari/askAri";
import { correctionNote } from "@/lib/ari/correctionNote";
import { checkAriAnswer, type AriAnswer, type AriRejectReason } from "@/lib/ari/checkAriAnswer";
import { fallbackAnswer } from "@/lib/ari/fallbackAnswer";
import { toAriInput } from "@/lib/ari/ariInput";
import { HIDDEN_PAIR_IDS, TRIO_IDS, seedComparison } from "./ariFixtures";

// U31: one retry with a short correction note before the backup answer. Same checks on the retry; one shared budget.
const trio = toAriInput(seedComparison(TRIO_IDS));
const hiddenPair = toAriInput(seedComparison(HIDDEN_PAIR_IDS));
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
const withChange = (change: (a: AriAnswer) => void) => {
  const a = valid();
  change(a);
  return JSON.stringify(a);
};
// Rejected answers, each carrying the marker ZEBRAFISH so we can prove it is never echoed.
const TOO_LONG = withChange((a) => (a.tradeoff = "ZEBRAFISH one. Two. Three. Four."));
const BANNED = withChange((a) => (a.summary = "ZEBRAFISH says CashOut Crew is the best."));
const MADE_UP = withChange((a) => (a.paths[1].longView = "ZEBRAFISH: Gold Coast Solar Fellowship shows 9 of 10."));
const GOOD = JSON.stringify(valid());

// A stand-in client that answers from a list (one per call) and records each request.
function scripted(...replies: (string | (() => Promise<string>))[]) {
  const calls: AriRequest[] = [];
  const client: AriClient = {
    complete: async (req) => {
      calls.push(req);
      const r = replies[Math.min(calls.length - 1, replies.length - 1)];
      return typeof r === "string" ? r : r();
    },
  };
  return { client, calls };
}
const later = (ms: number, value: string) => () => new Promise<string>((resolve) => setTimeout(() => resolve(value), ms));
const never = () => new Promise<string>(() => {});
const warnings = () => vi.spyOn(console, "warn").mockImplementation(() => {});
const logged = (spy: ReturnType<typeof warnings>) => spy.mock.calls.map((c) => String(c[0]));

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("correctionNote: names only the rule that failed", () => {
  it.each([
    ["invalid_json", "Your last reply was not valid JSON. Reply with the JSON object only."],
    ["bad_shape", "Your last reply did not have the required fields. Fill summary, paths, tradeoff and questions as described."],
    ["program_ids", "Your paths did not match the programs. Give one path per program id, in the same order as the comparison."],
    ["empty_text", "One of your fields was empty. Write every field."],
    ["unknown_number", "You wrote a number that is not in the input. Use only numbers copied exactly from the input."],
    ["unknown_pair", 'You wrote an "X of Y" that is not in the input. Copy each X of Y exactly as written, with its own path.'],
    [
      "misplaced_amount",
      "A dollar amount or months-at-$0 count was attached to the wrong program. Keep each one with its own path, copied exactly.",
    ],
    [
      "banned_word",
      'You used a word that is not allowed. Never recommend, rank, score or pick a path, and never write "best", "better", "worse", "percent" or "%".',
    ],
    [
      "hidden_outcome",
      'You gave an outcome for a path whose outcomes are hidden. For that path, say there are not enough reports yet and give no "X of Y".',
    ],
  ] as [AriRejectReason, string][])("1. %s → fixed note", (reason, note) => {
    expect(correctionNote(reason, GOOD, trio)).toBe(note);
  });

  it("2. too many sentences names the field, the path's name from the input, and the counts", () => {
    expect(correctionNote("too_many_sentences", TOO_LONG, trio)).toBe("Your tradeoff had 4 sentences; the limit is 3.");
    const effort = withChange((a) => (a.paths[1].effort = "Ask. Then ask again."));
    expect(correctionNote("too_many_sentences", effort, trio)).toBe(
      "Your effort line for Gold Coast Solar Fellowship had 2 sentences; the limit is 1.",
    );
    const summary = withChange((a) => (a.summary = "One. Two. Three. Four.")); // U34: summary limit 3
    expect(correctionNote("too_many_sentences", summary, trio)).toBe("Your summary had 4 sentences; the limit is 3.");
    const longView = withChange((a) => (a.paths[0].longView = "One. Two. Three. Four.")); // U33c: longView limit 3
    expect(correctionNote("too_many_sentences", longView, trio)).toBe(
      "Your long view for CashOut Crew had 4 sentences; the limit is 3.",
    );
  });

  it("3. too many sentences with no field found → a fixed general note", () => {
    expect(correctionNote("too_many_sentences", "not json", trio)).toBe(
      "One of your fields had too many sentences. Keep each field within its sentence limit.",
    );
  });

  it("4. never echoes the rejected text, for any reason", () => {
    const reasons: AriRejectReason[] = [
      "invalid_json", "bad_shape", "program_ids", "empty_text", "too_many_sentences",
      "unknown_number", "unknown_pair", "misplaced_amount", "banned_word", "hidden_outcome",
    ];
    for (const raw of [TOO_LONG, BANNED, MADE_UP, "ZEBRAFISH"])
      for (const r of reasons) expect(correctionNote(r, raw, trio).toLowerCase()).not.toContain("zebrafish");
  });
});

describe("askAri: one retry before the backup", () => {
  it("5. rejected, then a good retry → Ari's answer, two calls, log '→ ok'", async () => {
    const warn = warnings();
    const { client, calls } = scripted(TOO_LONG, GOOD);
    // U33 (Lance OK): stops and effort now come from the server, so they're compared to the backup's lines.
    const own = fallbackAnswer(trio).paths;
    const expected = { ...valid(), paths: valid().paths.map((p, i) => ({ ...p, stops: own[i].stops, effort: own[i].effort })) };
    expect(await askAri(trio, "", client)).toEqual({ source: "ari", answer: expected });
    expect(calls).toHaveLength(2);
    expect(logged(warn)).toEqual(["[ari] retry: too_many_sentences (tradeoff: 4 > 3) → ok"]);
  });

  it("6. the retry sends the same system prompt and facts plus the note; the first ask has no correction", async () => {
    warnings();
    const { client, calls } = scripted(MADE_UP, GOOD);
    await askAri(trio, "I need cash.", client);
    const first = JSON.parse(calls[0].user);
    const second = JSON.parse(calls[1].user);
    expect("correction" in first).toBe(false);
    expect(second.correction).toBe(correctionNote("unknown_number", MADE_UP, trio));
    delete second.correction;
    expect(second).toEqual(first);
    expect(calls[1].system).toBe(calls[0].system);
    expect(calls[1].user.toLowerCase()).not.toContain("zebrafish");
  });

  it("7. rejected twice → backup, both reasons logged", async () => {
    const warn = warnings();
    const { client, calls } = scripted(BANNED, MADE_UP);
    expect(await askAri(trio, "", client)).toEqual({ source: "backup", answer: fallbackAnswer(trio) });
    expect(calls).toHaveLength(2);
    expect(logged(warn)).toContain("[ari] retry: banned_word → backup: unknown_number");
    expect(logged(warn)).toContain("[ari] backup answer: unknown_number");
  });

  it("8. the retry goes through the same checks (a hidden outcome on the retry → backup)", async () => {
    warnings();
    const leak = JSON.stringify({
      summary: "Next Level Tech saw 8 of 10.",
      paths: hiddenPair.programs.map((p) => line(p.id, `${p.name} is one option.`)),
      tradeoff: "Each one trades cash now against where it led.",
      questions: ["When does pay start?", "What help comes after?"],
    });
    expect(checkAriAnswer(leak, hiddenPair)).toEqual({ ok: false, reason: "hidden_outcome" });
    const { client } = scripted("not json", leak);
    expect(await askAri(hiddenPair, "", client)).toEqual({ source: "backup", answer: fallbackAnswer(hiddenPair) });
  });

  it("9. never more than one retry", async () => {
    warnings();
    const { client, calls } = scripted(BANNED);
    await askAri(trio, "", client);
    expect(calls).toHaveLength(2);
  });

  it("10. no retry after a client error", async () => {
    warnings();
    const { client, calls } = scripted(() => Promise.reject(new Error("overloaded")));
    expect((await askAri(trio, "", client)).source).toBe("backup");
    expect(calls).toHaveLength(1);
  });

  it("11. the logs never carry the answer text or the note", async () => {
    const warn = warnings();
    await askAri(trio, "SECRET-NOTE in Pomona", scripted(TOO_LONG, BANNED).client);
    await askAri(trio, "SECRET-NOTE in Pomona", scripted(MADE_UP, GOOD).client);
    for (const l of logged(warn)) expect(l.toLowerCase()).not.toMatch(/zebrafish|secret-note/);
  });
});

describe("askAri: one shared time budget", () => {
  it("12. the budget is 20 s and a retry needs at least 7 s left", () => {
    expect(ARI_TIMEOUT_MS).toBe(20_000);
    expect(ARI_RETRY_MIN_MS).toBe(7_000);
  });

  it("13. no retry after a timeout", async () => {
    vi.useFakeTimers();
    warnings();
    const { client, calls } = scripted(never);
    const pending = askAri(trio, "", client);
    await vi.advanceTimersByTimeAsync(ARI_TIMEOUT_MS);
    expect((await pending).source).toBe("backup");
    expect(calls).toHaveLength(1);
  });

  it("14. a slow rejected first try leaves under 7 s → no retry, backup logged with 'no time to retry'", async () => {
    vi.useFakeTimers();
    const warn = warnings();
    const { client, calls } = scripted(later(ARI_TIMEOUT_MS - ARI_RETRY_MIN_MS + 1, BANNED), GOOD);
    const pending = askAri(trio, "", client);
    await vi.advanceTimersByTimeAsync(ARI_TIMEOUT_MS);
    expect((await pending).source).toBe("backup");
    expect(calls).toHaveLength(1);
    expect(logged(warn)).toEqual(["[ari] backup answer: banned_word; no time to retry"]);
  });

  it("15. exactly 7 s left → the retry runs", async () => {
    vi.useFakeTimers();
    warnings();
    const { client, calls } = scripted(later(ARI_TIMEOUT_MS - ARI_RETRY_MIN_MS, BANNED), GOOD);
    const pending = askAri(trio, "", client);
    await vi.advanceTimersByTimeAsync(ARI_TIMEOUT_MS);
    expect((await pending).source).toBe("ari");
    expect(calls).toHaveLength(2);
  });

  it("16. the retry shares the budget: a hanging retry ends at 20 s total and is aborted", async () => {
    vi.useFakeTimers();
    const warn = warnings();
    const { client, calls } = scripted(later(6_000, BANNED), never);
    let done = false;
    const pending = askAri(trio, "", client).then((r) => ((done = true), r));
    await vi.advanceTimersByTimeAsync(ARI_TIMEOUT_MS - 1);
    expect(done).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    expect((await pending).source).toBe("backup");
    expect(calls[1].signal.aborted).toBe(true);
    expect(logged(warn)).toContain("[ari] retry: banned_word → backup: timeout");
  });

  it("17. a retry that throws → backup with the error logged as the second reason", async () => {
    const warn = warnings();
    const { client } = scripted(BANNED, () => Promise.reject(new TypeError("boom")));
    expect((await askAri(trio, "", client)).source).toBe("backup");
    expect(logged(warn)).toContain("[ari] retry: banned_word → backup: error:TypeError");
  });
});

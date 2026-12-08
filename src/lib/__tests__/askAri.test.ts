import { afterEach, describe, it, expect, vi } from "vitest";
import { askAri, ARI_TIMEOUT_MS, type AriClient, type AriRequest } from "@/lib/ari/askAri";
import { fallbackAnswer } from "@/lib/ari/fallbackAnswer";
import type { AriAnswer } from "@/lib/ari/checkAriAnswer";
import { toAriInput } from "@/lib/ari/ariInput";
import { DEMO_IDS, TRIO_IDS, seedComparison, seedProjection } from "./ariFixtures";

// Reshaped Dec 4, 2026 (Lance OK): askAri takes the server-built AriInput, and answers use the new shape
// (old "takeaway" → "longView"). Tests 1–9 keep their cases and expected results.
const trio = toAriInput(seedComparison(TRIO_IDS));
const backup = fallbackAnswer(trio);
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

// A stand-in model client that returns `reply` and records each request.
function fakeClient(reply: string | (() => Promise<string>)) {
  const calls: AriRequest[] = [];
  const client: AriClient = {
    complete: async (req) => {
      calls.push(req);
      return typeof reply === "string" ? reply : reply();
    },
  };
  return { client, calls };
}

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("askAri", () => {
  it("1. returns Ari's answer when it passes the check", async () => {
    const { client } = fakeClient(JSON.stringify(validAnswer()));
    // U33 (Lance OK): stops and effort now come from the server, so they're compared to the backup's lines.
    expect(await askAri(trio, "", client)).toEqual({ source: "ari", answer: withServerPaths(validAnswer()) });
  });

  it("2. falls back when Ari invents a number", async () => {
    const a = validAnswer();
    a.paths[1].longView = "Gold Coast Solar Fellowship shows 9 of 10.";
    const { client } = fakeClient(JSON.stringify(a));
    expect(await askAri(trio, "", client)).toEqual({ source: "backup", answer: backup });
  });

  it("3. falls back when Ari uses a banned word", async () => {
    const a = validAnswer();
    a.summary = "Gold Coast Solar Fellowship is the best fit.";
    const { client } = fakeClient(JSON.stringify(a));
    expect(await askAri(trio, "", client)).toEqual({ source: "backup", answer: backup });
  });

  it("4. falls back when the client throws", async () => {
    const { client } = fakeClient(() => Promise.reject(new Error("model not found")));
    expect(await askAri(trio, "", client)).toEqual({ source: "backup", answer: backup });
  });

  it("5. falls back after 20 seconds (U31 budget, Lance OK Dec 6) and aborts the request", async () => {
    vi.useFakeTimers();
    const { client, calls } = fakeClient(() => new Promise<string>(() => {}));
    const pending = askAri(trio, "", client);
    await vi.advanceTimersByTimeAsync(ARI_TIMEOUT_MS);
    expect(ARI_TIMEOUT_MS).toBe(20_000);
    expect(await pending).toEqual({ source: "backup", answer: backup });
    expect(calls[0].signal.aborted).toBe(true);
  });

  it("6. falls back without calling anything when there is no client (no API key)", async () => {
    expect(await askAri(trio, "I need cash this week.", null)).toEqual({ source: "backup", answer: backup });
  });

  it("7. sends only the computed comparison plus the trimmed note, cut to 300 characters", async () => {
    const { client, calls } = fakeClient(JSON.stringify(validAnswer()));
    await askAri(trio, `  ${"x".repeat(350)}  `, client);
    const sent = JSON.parse(calls[0].user);
    expect(sent.situation).toBe("x".repeat(300));
    expect(sent.comparison.programs.map((p: { id: string }) => p.id)).toEqual(TRIO_IDS);
    expect(sent.comparison.programs[1].outcome).toMatchObject({ jobCount: 8, knownCount: 10 });
  });

  it("8. sends no situation when the note is blank", async () => {
    const { client, calls } = fakeClient(JSON.stringify(validAnswer()));
    await askAri(trio, "   ", client);
    expect(JSON.parse(calls[0].user).situation).toBeNull();
  });

  it("9. never logs the note, even when it falls back", async () => {
    const note = "SECRET-NOTE my parole officer is in Pomona";
    const spies = (["log", "info", "warn", "error", "debug"] as const).map((m) =>
      vi.spyOn(console, m).mockImplementation(() => {}),
    );
    await askAri(trio, note, fakeClient(() => Promise.reject(new Error(`failed: ${note}`))).client);
    await askAri(trio, note, fakeClient("not json").client);
    const logged = spies.flatMap((s) => s.mock.calls.flat()).map((arg) => String(arg instanceof Error ? arg.message : arg));
    expect(logged.some((line) => line.includes("SECRET-NOTE"))).toBe(false);
  });
});

describe("askAri: long view", () => {
  it("10. sends the long view and the answers as phrases; raw values and answer numbers stay on the server", async () => {
    const input = toAriInput(seedComparison(DEMO_IDS), seedProjection(DEMO_IDS), { money: "this_month", zeroPay: "no", hours: "20_30" });
    const { client, calls } = fakeClient("not json");
    vi.spyOn(console, "warn").mockImplementation(() => {});
    await askAri(input, "", client);
    const sent = JSON.parse(calls[0].user);
    expect(Object.keys(sent).sort()).toEqual(["answers", "comparison", "longView", "situation"]);
    expect(sent.longView.paths.map((p: { id: string }) => p.id)).toEqual(DEMO_IDS);
    expect(sent.longView.summary[0]).toBe("Most today: CashOut Crew, $3,802/month");
    expect(sent.answers).toEqual({
      money: "needs money coming in this month",
      zeroPay: "could not go months without pay",
      hours: "can work about 20 to 30 hours a week",
    });
    expect(JSON.stringify(sent)).not.toMatch(/this_month|20_30|tapAnswers|answerNumbers/);
  });

  it("11. a failed long-view ask falls back to the long-view template for the same answers", async () => {
    const input = toAriInput(seedComparison(DEMO_IDS), seedProjection(DEMO_IDS), { money: "this_month", zeroPay: "no", hours: "20_30" });
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const result = await askAri(input, "", fakeClient("not json").client);
    expect(result).toEqual({ source: "backup", answer: fallbackAnswer(input) });
    expect(result.answer.tradeoff).toContain("Most today: CashOut Crew, $3,802/month");
  });
});

// U33: the answer Ari wrote, with each path's stops and effort replaced by the server's (the backup's) lines.
function withServerPaths(a: ReturnType<typeof validAnswer>) {
  const own = fallbackAnswer(trio).paths;
  return { ...a, paths: a.paths.map((p, i) => ({ ...p, stops: own[i].stops, effort: own[i].effort })) };
}

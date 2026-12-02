import { afterEach, describe, it, expect, vi } from "vitest";
import { askAri, ARI_TIMEOUT_MS, type AriClient, type AriRequest } from "@/lib/ari/askAri";
import { fallbackAnswer } from "@/lib/ari/fallbackAnswer";
import type { AriAnswer } from "@/lib/ari/checkAriAnswer";
import { TRIO_IDS, seedComparison } from "./ariFixtures";

const trio = seedComparison(TRIO_IDS);
const backup = fallbackAnswer(trio);

function validAnswer(): AriAnswer {
  return {
    summary: "CashOut Crew pays the most per hour, and Big Rig Academy pays no cash. Gold Coast Solar Fellowship shows 8 of 10.",
    programs: [
      { id: "prog-cashout-crew", takeaway: "CashOut Crew pays $22–$28/hr, and 2 of 11 got a job." },
      { id: "prog-gold-coast-solar", takeaway: "Gold Coast Solar Fellowship pays $25/hr, and 8 of 10 got a job." },
      { id: "prog-big-rig-academy", takeaway: "Big Rig Academy pays no cash, and 6 of 7 got a job." },
    ],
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
    expect(await askAri(trio, "", client)).toEqual({ source: "ari", answer: validAnswer() });
  });

  it("2. falls back when Ari invents a number", async () => {
    const a = validAnswer();
    a.programs[1].takeaway = "Gold Coast Solar Fellowship shows 9 of 10.";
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

  it("5. falls back after 10 seconds and aborts the request", async () => {
    vi.useFakeTimers();
    const { client, calls } = fakeClient(() => new Promise<string>(() => {}));
    const pending = askAri(trio, "", client);
    await vi.advanceTimersByTimeAsync(ARI_TIMEOUT_MS);
    expect(ARI_TIMEOUT_MS).toBe(10_000);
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

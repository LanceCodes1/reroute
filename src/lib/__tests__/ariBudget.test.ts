// U31c: askAri takes a time budget from the action (the smaller of 20 s or the time left before the 24 s deadline).
import { afterEach, describe, expect, it, vi } from "vitest";
import { askAri, type AriClient, type AriRequest } from "@/lib/ari/askAri";
import { toAriInput } from "@/lib/ari/ariInput";
import { TRIO_IDS, seedComparison } from "./ariFixtures";

const trio = toAriInput(seedComparison(TRIO_IDS));
const NOT_JSON = "not an answer"; // fails the check, so a retry is considered

function scripted(...replies: (() => Promise<string>)[]) {
  const calls: AriRequest[] = [];
  const client: AriClient = {
    complete: (req) => {
      calls.push(req);
      return replies[Math.min(calls.length - 1, replies.length - 1)]();
    },
  };
  return { client, calls };
}
const later = (ms: number, value: string) => () => new Promise<string>((resolve) => setTimeout(() => resolve(value), ms));
const never = () => new Promise<string>(() => {});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("askAri: time budget", () => {
  it("a hung model call returns the backup when a 5 s budget ends, not at 20 s, and aborts the call", async () => {
    vi.useFakeTimers();
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const { client, calls } = scripted(never);
    let settled = false;
    const result = askAri(trio, "", client, 5_000).then((r) => ((settled = true), r));

    await vi.advanceTimersByTimeAsync(4_999);
    expect(settled).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    expect(settled).toBe(true);
    expect((await result).source).toBe("backup");
    expect(calls[0].signal.aborted).toBe(true);
  });

  it("the retry check uses the budget: 14 s budget, rejected answer at 8 s (6 s left) → no retry", async () => {
    vi.useFakeTimers();
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const { client, calls } = scripted(later(8_000, NOT_JSON), later(1_000, NOT_JSON));
    const result = askAri(trio, "", client, 14_000);
    await vi.advanceTimersByTimeAsync(8_000);

    expect((await result).source).toBe("backup");
    expect(calls).toHaveLength(1);
    expect(warn.mock.calls.map((c) => String(c[0])).some((l) => l.includes("no time to retry"))).toBe(true);
  });

  it("same timing with the full 20 s budget (12 s left) → the retry runs", async () => {
    vi.useFakeTimers();
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const { client, calls } = scripted(later(8_000, NOT_JSON), later(1_000, NOT_JSON));
    const result = askAri(trio, "", client);
    await vi.advanceTimersByTimeAsync(9_000);

    expect((await result).source).toBe("backup");
    expect(calls).toHaveLength(2);
  });
});

// U31c: the browser side of Ask Ari. A hung or failed action ends the spinner with a message in the panel.
import { afterEach, describe, expect, it, vi } from "vitest";
import { ARI_CLIENT_TIMEOUT_MS, ARI_TOO_LONG, askWithTimeout } from "@/lib/ari/askWithTimeout";

const TOO_LONG = { ok: false, message: "Ari is taking too long. Your comparison is still here. Try asking again." };
const ANSWER = { ok: true, result: { source: "ari" } } as const;

afterEach(() => vi.useRealTimers());

describe("askWithTimeout", () => {
  it("the limit is 28 s and the message is Lance's wording", () => {
    expect(ARI_CLIENT_TIMEOUT_MS).toBe(28_000);
    expect(ARI_TOO_LONG).toEqual(TOO_LONG);
  });

  it("a normal answer comes back unchanged, and no timer is left running", async () => {
    vi.useFakeTimers();
    const result = await askWithTimeout(async () => ANSWER);
    expect(result).toBe(ANSWER);
    expect(vi.getTimerCount()).toBe(0);
  });

  it("a hung action ends at 28 s with the message, not before", async () => {
    vi.useFakeTimers();
    let settled = false;
    const result = askWithTimeout(() => new Promise(() => {})).then((r) => ((settled = true), r));
    await vi.advanceTimersByTimeAsync(27_999);
    expect(settled).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    expect(await result).toEqual(TOO_LONG);
  });

  it("a thrown action (e.g. Vercel's 504) gives the message at once, never an error", async () => {
    vi.useFakeTimers();
    const result = await askWithTimeout(() => Promise.reject(new Error("An unexpected response was received from the server.")));
    expect(result).toEqual(TOO_LONG);
    expect(vi.getTimerCount()).toBe(0);
  });

  it("a late answer after the 28 s message never replaces it", async () => {
    vi.useFakeTimers();
    let finish!: (v: typeof ANSWER) => void;
    const result = askWithTimeout(() => new Promise<typeof ANSWER>((resolve) => (finish = resolve)));
    await vi.advanceTimersByTimeAsync(28_000);
    finish(ANSWER);
    await vi.advanceTimersByTimeAsync(5_000);
    expect(await result).toEqual(TOO_LONG);
  });
});

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SESSION_REFRESH_MS, refreshSession } from "@/lib/sessionRefresh";

// Ari orb (Lance, Dec 10): right before the orb sends a question, the Clerk session is refreshed so the server sees a fresh
// __session cookie (pages without Clerk's proxy never refresh it). If the refresh fails or is slow, ask anyway (today's behavior).
beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe("refreshSession", () => {
  it("1. asks Clerk for a fresh token, skipping the cache", async () => {
    const getToken = vi.fn().mockResolvedValue("jwt");
    await refreshSession(getToken);
    expect(getToken).toHaveBeenCalledTimes(1);
    expect(getToken).toHaveBeenCalledWith({ skipCache: true });
  });

  it("2. a failed refresh is swallowed: the ask goes ahead", async () => {
    await expect(refreshSession(vi.fn().mockRejectedValue(new Error("network")))).resolves.toBeUndefined();
    await expect(
      refreshSession(() => {
        throw new Error("sync");
      }),
    ).resolves.toBeUndefined();
  });

  it("3. a slow refresh is cut off after the limit, so a hung Clerk never delays the ask more than that", async () => {
    let finished = false;
    const run = refreshSession(() => new Promise(() => {})).then(() => (finished = true));
    await vi.advanceTimersByTimeAsync(SESSION_REFRESH_MS - 1);
    expect(finished).toBe(false);
    await vi.advanceTimersByTimeAsync(2);
    await run;
    expect(finished).toBe(true);
    expect(SESSION_REFRESH_MS).toBeLessThanOrEqual(4_000);
  });

  it("4. signed out (getToken gives null): nothing breaks", async () => {
    await expect(refreshSession(vi.fn().mockResolvedValue(null))).resolves.toBeUndefined();
  });
});

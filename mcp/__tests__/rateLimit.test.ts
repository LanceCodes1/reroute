import { describe, expect, it } from "vitest";
import { createRateLimiter, PER_CALLER_PER_MINUTE, TOTAL_PER_MINUTE } from "../rateLimit";

// B2: rate limits for the remote MCP endpoint, in memory (no database, no schema change). Lance: 120/min per caller,
// 600/min total.
describe("createRateLimiter", () => {
  it("uses Lance's limits", () => {
    expect(PER_CALLER_PER_MINUTE).toBe(120);
    expect(TOTAL_PER_MINUTE).toBe(600);
  });

  it("lets a caller make 120 calls in a minute, then refuses with the seconds to wait", () => {
    const limiter = createRateLimiter({ perCaller: 120, total: 600 });
    const t = 1_000_000;
    for (let i = 0; i < 120; i++) expect(limiter.take("a", t + i).ok).toBe(true);
    const no = limiter.take("a", t + 500);
    expect(no.ok).toBe(false);
    if (no.ok) throw new Error("expected a refusal");
    expect(no.retryAfterSeconds).toBeGreaterThanOrEqual(1);
    expect(no.retryAfterSeconds).toBeLessThanOrEqual(60);
  });

  it("one caller hitting the limit doesn't block another", () => {
    const limiter = createRateLimiter({ perCaller: 2, total: 600 });
    limiter.take("a", 0);
    limiter.take("a", 0);
    expect(limiter.take("a", 0).ok).toBe(false);
    expect(limiter.take("b", 0).ok).toBe(true);
  });

  it("the total cap applies across all callers", () => {
    const limiter = createRateLimiter({ perCaller: 120, total: 5 });
    for (let i = 0; i < 5; i++) expect(limiter.take(`caller-${i}`, 0).ok).toBe(true);
    expect(limiter.take("caller-new", 0).ok).toBe(false);
  });

  it("a new minute starts fresh", () => {
    const limiter = createRateLimiter({ perCaller: 1, total: 600 });
    expect(limiter.take("a", 0).ok).toBe(true);
    expect(limiter.take("a", 59_999).ok).toBe(false);
    expect(limiter.take("a", 60_000).ok).toBe(true);
  });

  it("a refused call doesn't use up the total", () => {
    const limiter = createRateLimiter({ perCaller: 1, total: 2 });
    limiter.take("a", 0);
    expect(limiter.take("a", 0).ok).toBe(false); // refused for the caller
    expect(limiter.take("b", 0).ok).toBe(true); // the total still had room
  });

  it("forgets old callers, so memory can't grow without bound", () => {
    const limiter = createRateLimiter({ perCaller: 120, total: 100_000 });
    for (let i = 0; i < 5_000; i++) limiter.take(`c${i}`, 0);
    limiter.take("later", 120_000);
    expect(limiter.size()).toBeLessThanOrEqual(1);
  });
});

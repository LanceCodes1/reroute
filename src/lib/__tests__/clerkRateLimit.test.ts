import { describe, expect, it } from "vitest";
import { CLERK_RETRY_FALLBACK_MS, CLERK_RETRY_MAX_MS, isClerkRateLimitError, isClerkRateLimited, retryAfterMs } from "@/lib/clerkRateLimit";

// e2e helper logic (Lance approved, Dec 7): when Clerk Development answers a page load with its own rate-limit JSON instead
// of our page, wait for Retry-After (or 10 s) and try once more.
const CLERK_429 = '{"errors":[{"code":"too_many_requests","message":"Too many requests. Please try again in a bit."}]}';

describe("isClerkRateLimited", () => {
  it("spots Clerk's too_many_requests answer", () => {
    expect(isClerkRateLimited(CLERK_429)).toBe(true);
    expect(isClerkRateLimited(`  ${CLERK_429}\n`)).toBe(true);
    expect(isClerkRateLimited('{"errors":[{"code": "too_many_requests"}]}')).toBe(true);
  });

  it("does not fire on our own pages or other errors", () => {
    expect(isClerkRateLimited("")).toBe(false);
    expect(isClerkRateLimited("See where paid programs actually lead.")).toBe(false);
    expect(isClerkRateLimited('{"errors":[{"code":"form_identifier_not_found"}]}')).toBe(false);
    expect(isClerkRateLimited("You've used today's 50 Ari answers. Too many requests? Back tomorrow.")).toBe(false);
  });

  it("only reads the JSON code, so a page that merely mentions the word can't trigger a wait", () => {
    expect(isClerkRateLimited("Our notes: too_many_requests is Clerk's code.")).toBe(false);
  });
});

// @clerk/testing's signIn throws "Failed to sign in with email <email>: <message>", and the message is the HTTP status text.
describe("isClerkRateLimitError", () => {
  it("spots the error the sign-in helper really throws on a 429", () => {
    expect(isClerkRateLimitError(new Error("Failed to sign in with email someone@example.com: Too Many Requests"))).toBe(true);
    expect(isClerkRateLimitError("Error: Failed to sign in with email x: too_many_requests")).toBe(true);
    expect(isClerkRateLimitError(new Error("Request failed with status code 429"))).toBe(true);
  });

  it("lets every other sign-in failure through unchanged", () => {
    expect(isClerkRateLimitError(new Error("Failed to sign in with email x: No user found with email: x"))).toBe(false);
    expect(isClerkRateLimitError(new Error("Failed to sign in with email x: "))).toBe(false);
    expect(isClerkRateLimitError(new Error("Timeout 4290ms exceeded"))).toBe(false);
  });
});

describe("retryAfterMs", () => {
  it("reads Retry-After in seconds", () => {
    expect(retryAfterMs("7")).toBe(7_000);
    expect(retryAfterMs(" 3 ")).toBe(3_000);
  });

  it("falls back to 10 s when the header is missing or unreadable", () => {
    expect(CLERK_RETRY_FALLBACK_MS).toBe(10_000);
    expect(retryAfterMs(undefined)).toBe(10_000);
    expect(retryAfterMs(null)).toBe(10_000);
    expect(retryAfterMs("")).toBe(10_000);
    expect(retryAfterMs("soon")).toBe(10_000);
    expect(retryAfterMs("-5")).toBe(10_000);
  });

  it("reads an HTTP date, measured from now", () => {
    const now = Date.parse("2026-12-07T10:00:00Z");
    expect(retryAfterMs("Mon, 07 Dec 2026 10:00:05 GMT", now)).toBe(5_000);
    expect(retryAfterMs("Mon, 07 Dec 2026 09:59:00 GMT", now)).toBe(0); // already passed: go now
  });

  it("never waits longer than the cap, so a test can't run out its 60 s timeout waiting", () => {
    expect(CLERK_RETRY_MAX_MS).toBe(30_000);
    expect(retryAfterMs("120")).toBe(30_000);
  });
});

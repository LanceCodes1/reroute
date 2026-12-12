import { describe, expect, it, vi } from "vitest";
import { NO_MIDDLEWARE, resolveUserId } from "@/lib/ariAuth";

// Ari orb (Lance, Dec 10): the orb runs Ask Ari from pages Clerk's middleware doesn't cover. There auth() throws
// "can't detect usage of clerkMiddleware()", so the session is read straight from the request instead.
const NO_MW = new Error("Clerk: auth() was called but Clerk can't detect usage of clerkMiddleware(). Please ensure the following: …");

describe("resolveUserId", () => {
  it("1. middleware ran: auth() answers, the request is never read again", async () => {
    const fromRequest = vi.fn();
    expect(await resolveUserId({ auth: async () => ({ userId: "user_a" }), fromRequest })).toBe("user_a");
    expect(await resolveUserId({ auth: async () => ({ userId: null }), fromRequest })).toBeNull();
    expect(fromRequest).not.toHaveBeenCalled();
  });

  it("2. no middleware on this page: the session comes from the request", async () => {
    const fromRequest = vi.fn().mockResolvedValue("user_b");
    expect(await resolveUserId({ auth: async () => Promise.reject(NO_MW), fromRequest })).toBe("user_b");
    expect(fromRequest).toHaveBeenCalledTimes(1);
  });

  it("3. no middleware and no session: signed out (null)", async () => {
    expect(await resolveUserId({ auth: async () => Promise.reject(NO_MW), fromRequest: async () => null })).toBeNull();
  });

  it("4. any other auth() error is not hidden: it still throws (the action's own handling applies)", async () => {
    const fromRequest = vi.fn();
    await expect(resolveUserId({ auth: async () => Promise.reject(new Error("Clerk unreachable")), fromRequest })).rejects.toThrow("Clerk unreachable");
    expect(fromRequest).not.toHaveBeenCalled();
  });

  it("5. the no-middleware message matcher matches Clerk's wording only", () => {
    expect(NO_MIDDLEWARE.test(NO_MW.message)).toBe(true);
    expect(NO_MIDDLEWARE.test("Clerk unreachable")).toBe(false);
  });
});

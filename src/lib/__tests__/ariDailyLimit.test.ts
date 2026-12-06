import { afterEach, describe, it, expect, vi } from "vitest";
import { ARI_DAILY_LIMIT, ARI_RAISED_DAILY_LIMIT, ariDailyLimit } from "@/lib/ari/ariDailyLimit";

// Fictional Clerk-style ids for tests only; real ids live in the ARI_RAISED_LIMIT_USER_IDS env var, never in code.
const A = "user_testA111";
const B = "user_testB222";
const SMOKE = "user_testSmoke999";

describe("ariDailyLimit (Option B: allowlist of Clerk user ids, Lance OK Dec 5, 2026)", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("1. a user who isn't listed gets 10", () => {
    expect(ariDailyLimit({ userId: B, raisedIds: A })).toBe(10);
  });

  it("2. a listed user gets 50", () => {
    expect(ariDailyLimit({ userId: A, raisedIds: `${A},${B}` })).toBe(50);
    expect(ariDailyLimit({ userId: B, raisedIds: `${A},${B}` })).toBe(50);
  });

  it("3. a user like the smoke account, not listed, gets 10", () => {
    expect(ariDailyLimit({ userId: SMOKE, raisedIds: `${A},${B}` })).toBe(10);
  });

  it("4. no env value, an empty value, or only spaces and commas: everyone gets 10", () => {
    for (const raisedIds of [undefined, "", "   ", " , ,, "]) {
      expect(ariDailyLimit({ userId: A, raisedIds }), String(raisedIds)).toBe(10);
    }
  });

  it("5. spaces around ids are trimmed and empty entries skipped", () => {
    const raisedIds = ` ${A} , ,${B} `;
    expect(ariDailyLimit({ userId: A, raisedIds })).toBe(50);
    expect(ariDailyLimit({ userId: B, raisedIds })).toBe(50);
  });

  it("6. matching is exact: no partial or prefix matches, and case matters", () => {
    expect(ariDailyLimit({ userId: "user_testA", raisedIds: A })).toBe(10); // prefix of a listed id
    expect(ariDailyLimit({ userId: `${A}x`, raisedIds: A })).toBe(10); // listed id is a prefix of it
    expect(ariDailyLimit({ userId: A.toUpperCase(), raisedIds: A })).toBe(10);
    expect(ariDailyLimit({ userId: A, raisedIds: `${A}9,${B}` })).toBe(10);
  });

  it("7. a null or empty userId gets 10, even if the list has an empty entry", () => {
    for (const userId of [null, undefined, "", "  "]) {
      expect(ariDailyLimit({ userId, raisedIds: `${A},,${B}, ` }), String(userId)).toBe(10);
    }
  });

  it("8. the raised limit is a fixed constant in code, never read from the env", () => {
    expect(ARI_DAILY_LIMIT).toBe(10);
    expect(ARI_RAISED_DAILY_LIMIT).toBe(50);
    vi.stubEnv("ARI_RAISED_DAILY_LIMIT", "100000");
    vi.stubEnv("ARI_DAILY_LIMIT", "100000");
    expect(ariDailyLimit({ userId: A, raisedIds: A })).toBe(50);
    expect(ariDailyLimit({ userId: B, raisedIds: A })).toBe(10);
    // A number in the list is just part of an id, never a limit.
    expect(ariDailyLimit({ userId: A, raisedIds: `${A}=100000` })).toBe(10);
  });
});

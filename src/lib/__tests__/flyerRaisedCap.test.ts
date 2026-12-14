import { describe, expect, it } from "vitest";
import {
  FLYER_DAILY_CAP,
  FLYER_RAISED_DAILY_CAP,
  NAVIGATOR_POLICY,
  PARTICIPANT_POLICY,
  flyerCapCheck,
  flyerPolicyFor,
} from "@/lib/flyer/flyerCap";

// Lance, Dec 13 (a-flyer-allowlist): accounts listed in FLYER_RAISED_LIMIT_USER_IDS (comma-separated Clerk user ids,
// read on the server only) get 50 flyer readings a day, on both the navigator and the participant routes. Unset,
// empty or garbled config raises nobody. Each route keeps its own count key and its own rules (navigator-only stays).
const ME = "user_raised_1";
const OTHER = "user_plain_2";

describe("flyerPolicyFor: the raised flyer limit", () => {
  it("the raised number is fixed in code at 50", () => {
    expect(FLYER_RAISED_DAILY_CAP).toBe(50);
  });

  it("a listed id gets 50 on both routes, with the route's own key and rules", () => {
    for (const base of [PARTICIPANT_POLICY, NAVIGATOR_POLICY]) {
      const p = flyerPolicyFor(base, { userId: ME, raisedIds: `${ME},${OTHER}x` });
      expect(p).toEqual({ ...base, cap: 50 });
    }
  });

  it("an unlisted id keeps 3 (participant) or 20 (navigator)", () => {
    expect(flyerPolicyFor(PARTICIPANT_POLICY, { userId: OTHER, raisedIds: ME }).cap).toBe(3);
    expect(flyerPolicyFor(NAVIGATOR_POLICY, { userId: OTHER, raisedIds: ME }).cap).toBe(FLYER_DAILY_CAP);
    expect(FLYER_DAILY_CAP).toBe(20);
  });

  it("missing or empty config changes nothing for anyone", () => {
    for (const raisedIds of [undefined, "", " ", ",", " , ,"]) {
      expect(flyerPolicyFor(PARTICIPANT_POLICY, { userId: ME, raisedIds })).toEqual(PARTICIPANT_POLICY);
      expect(flyerPolicyFor(NAVIGATOR_POLICY, { userId: ME, raisedIds })).toEqual(NAVIGATOR_POLICY);
    }
  });

  it("exact matches only: spaces around ids are fine; partial, case-changed or empty ids don't match", () => {
    expect(flyerPolicyFor(PARTICIPANT_POLICY, { userId: ME, raisedIds: `  ${ME} , ${OTHER} ` }).cap).toBe(50);
    expect(flyerPolicyFor(PARTICIPANT_POLICY, { userId: ME, raisedIds: `${ME}_extra` }).cap).toBe(3);
    expect(flyerPolicyFor(PARTICIPANT_POLICY, { userId: ME, raisedIds: ME.toUpperCase() }).cap).toBe(3);
    expect(flyerPolicyFor(PARTICIPANT_POLICY, { userId: "user", raisedIds: ME }).cap).toBe(3);
    for (const userId of [null, undefined, "", "  "]) {
      expect(flyerPolicyFor(PARTICIPANT_POLICY, { userId, raisedIds: `${ME},,` }).cap).toBe(3);
    }
  });

  it("the raised cap is what the count check uses: the 4th and the 50th are allowed, the 51st is not", () => {
    const now = new Date("2026-12-13T20:00:00Z");
    const p = flyerPolicyFor(PARTICIPANT_POLICY, { userId: ME, raisedIds: ME });
    const day = flyerCapCheck({}, now, p).next.day;
    const at = (count: number) => flyerCapCheck({ [p.key]: { day, count } }, now, p).allowed;
    expect(at(3)).toBe(true);
    expect(at(49)).toBe(true);
    expect(at(50)).toBe(false);
    // Unlisted: still stops after 3.
    expect(flyerCapCheck({ [PARTICIPANT_POLICY.key]: { day, count: 3 } }, now, PARTICIPANT_POLICY).allowed).toBe(false);
  });
});

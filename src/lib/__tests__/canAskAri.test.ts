import { describe, it, expect } from "vitest";
import { canAskAri } from "@/lib/ari/canAskAri";

describe("canAskAri", () => {
  it("1. signed out gets the quick summary, even with no asks today", () => {
    expect(canAskAri({ signedIn: false, asksToday: 0, limit: 10 })).toBe("quick");
  });

  it("2. signed out stays quick even past the limit (no live calls without sign-in)", () => {
    expect(canAskAri({ signedIn: false, asksToday: 50, limit: 10 })).toBe("quick");
  });

  it("3. signed out with bad numbers is still quick", () => {
    expect(canAskAri({ signedIn: false, asksToday: Number.NaN, limit: Number.NaN })).toBe("quick");
  });

  it("4. signed in with 0 asks today is live", () => {
    expect(canAskAri({ signedIn: true, asksToday: 0, limit: 10 })).toBe("live");
  });

  it("5. signed in with 9 asks today is live (the 10th ask)", () => {
    expect(canAskAri({ signedIn: true, asksToday: 9, limit: 10 })).toBe("live");
  });

  it("6. signed in with 10 asks today is over the limit", () => {
    expect(canAskAri({ signedIn: true, asksToday: 10, limit: 10 })).toBe("over_limit");
  });

  it("7. signed in with 11 asks today is over the limit", () => {
    expect(canAskAri({ signedIn: true, asksToday: 11, limit: 10 })).toBe("over_limit");
  });

  it("8. negative asksToday fails closed", () => {
    expect(canAskAri({ signedIn: true, asksToday: -1, limit: 10 })).toBe("over_limit");
  });

  it("9. NaN asksToday fails closed", () => {
    expect(canAskAri({ signedIn: true, asksToday: Number.NaN, limit: 10 })).toBe("over_limit");
  });

  it("10. Infinity or a fraction for asksToday fails closed", () => {
    expect(canAskAri({ signedIn: true, asksToday: Number.POSITIVE_INFINITY, limit: 10 })).toBe("over_limit");
    expect(canAskAri({ signedIn: true, asksToday: 2.5, limit: 10 })).toBe("over_limit");
  });

  it("11. limit 0 means no live asks", () => {
    expect(canAskAri({ signedIn: true, asksToday: 0, limit: 0 })).toBe("over_limit");
  });

  it("12. a NaN, negative, infinite or fractional limit fails closed", () => {
    for (const limit of [Number.NaN, -5, Number.POSITIVE_INFINITY, 2.5]) {
      expect(canAskAri({ signedIn: true, asksToday: 0, limit })).toBe("over_limit");
    }
  });

  it("13. a non-boolean signedIn (e.g. a truthy string) is treated as signed out", () => {
    expect(canAskAri({ signedIn: "yes" as unknown as boolean, asksToday: 0, limit: 10 })).toBe("quick");
  });
});

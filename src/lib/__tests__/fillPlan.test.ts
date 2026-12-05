import { describe, it, expect } from "vitest";
import { planFill } from "@/lib/fillPlan";

// The fill script may write a column only while it is empty in the database: null, or an empty list.
// verificationStatus defaults to UNVERIFIED (never null), so it counts as empty only while verifiedAt is null.

describe("planFill: only empty columns are written", () => {
  it("1. sets columns that are null", () => {
    expect(planFill({ hoursPerWeek: null, rules: null }, { hoursPerWeek: 30, rules: "Be on time." })).toEqual({
      hoursPerWeek: 30,
      rules: "Be on time.",
    });
  });

  it("2. never overwrites a value that is already there, even a 0 or an empty string", () => {
    expect(
      planFill(
        { hoursPerWeek: 25, yearlyGrowthBps: 0, rules: "", credentialEarned: "Class A CDL" },
        { hoursPerWeek: 30, yearlyGrowthBps: 300, rules: "New rule", credentialEarned: "Other" },
      ),
    ).toEqual({});
  });

  it("3. an empty list counts as empty; a list with items is kept", () => {
    expect(planFill({ whatYouDo: [], requirementTags: ["GED"] }, { whatYouDo: ["Drive"], requirementTags: ["TB_TEST"] })).toEqual({
      whatYouDo: ["Drive"],
    });
  });

  it("4. a desired null or empty list is never written (nothing to fill)", () => {
    expect(planFill({ rules: null, whatYouDo: [] }, { rules: null, whatYouDo: [] })).toEqual({});
  });

  it("5. columns the database row doesn't have are never written", () => {
    expect(planFill({ hoursPerWeek: null }, { hoursPerWeek: 30, name: "Renamed" })).toEqual({ hoursPerWeek: 30 });
  });

  it("6. VERIFIED is set (with verifiedAt) only while the row is UNVERIFIED and has no verifiedAt", () => {
    const at = new Date("2026-12-04T20:00:00Z");
    const want = { verificationStatus: "VERIFIED", verifiedAt: at };
    expect(planFill({ verificationStatus: "UNVERIFIED", verifiedAt: null }, want)).toEqual(want);
  });

  it("7. a row a navigator already verified, or that has a verifiedAt, is left alone", () => {
    const want = { verificationStatus: "VERIFIED", verifiedAt: new Date("2026-12-04T20:00:00Z") };
    expect(planFill({ verificationStatus: "VERIFIED", verifiedAt: new Date("2026-11-01T00:00:00Z") }, want)).toEqual({});
    expect(planFill({ verificationStatus: "UNVERIFIED", verifiedAt: new Date("2026-11-01T00:00:00Z") }, want)).toEqual({});
  });

  it("8. UNVERIFIED in the seed never changes the row", () => {
    expect(planFill({ verificationStatus: "VERIFIED", verifiedAt: null }, { verificationStatus: "UNVERIFIED", verifiedAt: null })).toEqual({});
  });

  it("9. doesn't change its inputs", () => {
    const current = { hoursPerWeek: null, whatYouDo: [] as string[] };
    const desired = { hoursPerWeek: 30, whatYouDo: ["Drive"] };
    const before = JSON.stringify([current, desired]);
    planFill(current, desired);
    expect(JSON.stringify([current, desired])).toBe(before);
  });
});

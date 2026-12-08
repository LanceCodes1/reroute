import { describe, expect, it } from "vitest";
import { ARI_ACCESS_LINE, ARI_PAGE_HREF, ariHref, ariReturnTo, compareHref, tabPicksForAri } from "@/lib/ariPage";
import { serializePicks } from "@/lib/comparePick";
import { activeKey } from "@/lib/appShell";

// U39: Ask Ari's own page. Links carry the same ids as the comparison; with no ids it uses this tab's picks.
describe("Ask Ari page links", () => {
  it("is /ari", () => {
    expect(ARI_PAGE_HREF).toBe("/ari");
  });
  it("carries the comparison's ids, in order", () => {
    expect(ariHref(["prog-a", "prog-b", "prog-c"])).toBe("/ari?ids=prog-a,prog-b,prog-c");
    expect(compareHref(["prog-a", "prog-b"])).toBe("/compare?ids=prog-a,prog-b");
  });
  it("encodes anything unsafe in an id", () => {
    expect(ariHref(["a&b", "c d"])).toBe("/ari?ids=a%26b,c%20d");
  });
  it("signing in comes back to the same /ari address with its ids", () => {
    expect(ariReturnTo(["prog-a", "prog-b"])).toBe("/ari?ids=prog-a%2Cprog-b");
  });
});

describe("tabPicksForAri (no ids in the address: use this tab's picks)", () => {
  const active = ["a", "b", "c", "d"];
  it("uses 2 or 3 picked programs, in pick order", () => {
    expect(tabPicksForAri(serializePicks(["b", "a"]), active)).toEqual(["b", "a"]);
    expect(tabPicksForAri(serializePicks(["c", "a", "d"]), active)).toEqual(["c", "a", "d"]);
  });
  it("gives null (use the example) for none, one, or nothing readable", () => {
    for (const raw of [null, "", "{", serializePicks([]), serializePicks(["a"])]) expect(tabPicksForAri(raw, active)).toBeNull();
  });
  it("doesn't count retired or unknown programs", () => {
    expect(tabPicksForAri(serializePicks(["a", "gone"]), active)).toBeNull();
    expect(tabPicksForAri(serializePicks(["a", "gone", "b"]), active)).toEqual(["a", "b"]);
  });
});

describe("Ask Ari access line", () => {
  it("says who gets what (Lance's words)", () => {
    expect(ARI_ACCESS_LINE).toBe("Signed out: a quick summary. Signed in: live answers from Ari.");
  });
});

describe("nav highlight", () => {
  it("highlights Ask Ari on /ari only", () => {
    expect(activeKey("/ari")).toBe("ask");
    expect(activeKey("/arix")).toBeNull();
    expect(activeKey("/compare")).toBe("compare");
  });
});

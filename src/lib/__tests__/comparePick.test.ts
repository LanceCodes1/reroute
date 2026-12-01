import { describe, it, expect } from "vitest";
import { buildCompareHref, togglePick } from "@/lib/comparePick";

describe("togglePick", () => {
  it("1. adds the first pick", () => {
    expect(togglePick([], "a")).toEqual(["a"]);
  });

  it("2. keeps pick order when adding", () => {
    expect(togglePick(["a"], "b")).toEqual(["a", "b"]);
  });

  it("3. toggling a picked id removes it", () => {
    expect(togglePick(["a", "b"], "a")).toEqual(["b"]);
  });

  it("4. a fourth pick is ignored when full", () => {
    expect(togglePick(["a", "b", "c"], "d")).toEqual(["a", "b", "c"]);
  });

  it("5. a full list can still remove a picked id", () => {
    expect(togglePick(["a", "b", "c"], "b")).toEqual(["a", "c"]);
  });

  it("6. never mutates the input array", () => {
    // A frozen array throws on any push or splice, so an in-place edit would fail here.
    const added = Object.freeze(["a"]) as string[];
    expect(togglePick(added, "b")).toEqual(["a", "b"]);
    expect(added).toEqual(["a"]);

    const removed = Object.freeze(["a", "b"]) as string[];
    expect(togglePick(removed, "a")).toEqual(["b"]);
    expect(removed).toEqual(["a", "b"]);

    const full = Object.freeze(["a", "b", "c"]) as string[];
    expect(togglePick(full, "d")).toEqual(["a", "b", "c"]);
    expect(full).toEqual(["a", "b", "c"]);
  });
});

describe("buildCompareHref", () => {
  it("7. joins the ids in pick order", () => {
    expect(buildCompareHref(["a", "b"])).toBe("/compare?ids=a,b");
  });

  it("8. encodes each id", () => {
    expect(buildCompareHref(["a b", "c"])).toBe("/compare?ids=a%20b,c");
  });
});

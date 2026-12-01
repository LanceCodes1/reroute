import { describe, it, expect } from "vitest";
import { matchSelection } from "@/lib/matchSelection";

// Extra fields prove full rows pass through unchanged.
const a = { id: "a", name: "Alpha" };
const b = { id: "b", name: "Beta" };
const c = { id: "c", name: "Gamma" };

describe("matchSelection", () => {
  it("12. returns programs in the picked order, not database order", () => {
    const result = matchSelection(["c", "a"], [a, c]);
    expect(result).toEqual({ ordered: [c, a], missingCount: 0 });
    expect(result.ordered[0]).toBe(c); // same object, not a copy
  });

  it("13. counts an id with no program as missing", () => {
    expect(matchSelection(["a", "x", "b"], [a, b])).toEqual({ ordered: [a, b], missingCount: 1 });
  });

  it("14. no programs means every id is missing", () => {
    expect(matchSelection(["x", "y"], [])).toEqual({ ordered: [], missingCount: 2 });
  });

  it("15. leaves out a program whose id was not picked", () => {
    expect(matchSelection(["a", "b"], [a, b, c])).toEqual({ ordered: [a, b], missingCount: 0 });
  });

  it("16. output has exactly the 2 keys", () => {
    expect(Object.keys(matchSelection(["a"], [a])).sort()).toEqual(["missingCount", "ordered"]);
  });
});

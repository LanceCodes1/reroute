import { describe, expect, it } from "vitest";
import { nextTabIndex } from "@/lib/routes/tabKeys";

describe("nextTabIndex (U21 tabs: arrow keys, Home and End; wraps around)", () => {
  it("1. ArrowRight moves to the next tab and wraps from the last to the first", () => {
    expect(nextTabIndex(0, "ArrowRight", 3)).toBe(1);
    expect(nextTabIndex(2, "ArrowRight", 3)).toBe(0);
  });

  it("2. ArrowLeft moves to the previous tab and wraps from the first to the last", () => {
    expect(nextTabIndex(1, "ArrowLeft", 3)).toBe(0);
    expect(nextTabIndex(0, "ArrowLeft", 3)).toBe(2);
  });

  it("3. Home goes to the first tab, End to the last", () => {
    expect(nextTabIndex(2, "Home", 3)).toBe(0);
    expect(nextTabIndex(0, "End", 3)).toBe(2);
  });

  it("4. any other key leaves the selection alone (null)", () => {
    for (const key of ["Enter", " ", "ArrowUp", "ArrowDown", "Tab", "a"]) expect(nextTabIndex(1, key, 3), key).toBeNull();
  });

  it("5. no tabs, or a current index out of range, never gives a bad index", () => {
    expect(nextTabIndex(0, "ArrowRight", 0)).toBeNull();
    expect(nextTabIndex(7, "ArrowRight", 3)).toBe(0);
    expect(nextTabIndex(-1, "ArrowLeft", 3)).toBe(2);
  });
});

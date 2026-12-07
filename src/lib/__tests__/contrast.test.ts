import { describe, expect, it } from "vitest";
import { contrastRatio, luminance } from "@/lib/contrast";

describe("contrastRatio", () => {
  it("is 21 for black on white and 1 for the same color", () => {
    expect(contrastRatio("#000000", "#FFFFFF")).toBeCloseTo(21, 5);
    expect(contrastRatio("#FFBF47", "#FFBF47")).toBeCloseTo(1, 5);
  });

  it("does not depend on which color is first", () => {
    expect(contrastRatio("#101820", "#FFBF47")).toBeCloseTo(contrastRatio("#FFBF47", "#101820"), 10);
  });

  it("matches the Phase 0 audit values", () => {
    expect(contrastRatio("#101820", "#FFBF47")).toBeCloseTo(10.9, 1); // label on Signal Amber
    expect(contrastRatio("#687580", "#F6F5F0")).toBeCloseTo(4.33, 2); // the old Balanced Slate on Warm Canvas
    expect(contrastRatio("#5F6B76", "#F6F5F0")).toBeCloseTo(5.0, 1); // the adjusted one
  });

  it("luminance: white is 1 and black is 0", () => {
    expect(luminance("#FFFFFF")).toBeCloseTo(1, 10);
    expect(luminance("#000000")).toBe(0);
  });

  it("rejects anything that is not #RRGGBB", () => {
    expect(() => contrastRatio("red", "#FFFFFF")).toThrow();
    expect(() => contrastRatio("#FFF", "#FFFFFF")).toThrow();
  });
});

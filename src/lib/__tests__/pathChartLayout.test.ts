import { describe, it, expect } from "vitest";
import { spreadLabels, wrapLabel } from "@/lib/pathChart/layout";

describe("spreadLabels", () => {
  it("leaves well-separated labels where they want to be", () => {
    expect(spreadLabels([50, 150, 250], 40, 0, 300)).toEqual([50, 150, 250]);
  });
  it("pushes crowded labels apart by the minimum gap, keeping their order", () => {
    expect(spreadLabels([100, 105, 110], 40, 0, 300)).toEqual([100, 140, 180]);
  });
  it("returns positions in the input order, not sorted order", () => {
    expect(spreadLabels([200, 100], 40, 0, 300)).toEqual([200, 100]);
    expect(spreadLabels([110, 100], 40, 0, 300)).toEqual([140, 100]);
  });
  it("shifts back up when pushing down would run past the bottom", () => {
    expect(spreadLabels([280, 285], 40, 0, 300)).toEqual([260, 300]);
  });
  it("never goes above the top", () => {
    expect(spreadLabels([-20, 0], 40, 0, 300)).toEqual([0, 40]);
  });
  it("handles no labels and one label", () => {
    expect(spreadLabels([], 40, 0, 300)).toEqual([]);
    expect(spreadLabels([500], 40, 0, 300)).toEqual([300]);
  });
});

describe("wrapLabel", () => {
  it("keeps a short name on one line", () => {
    expect(wrapLabel("CashOut Crew", 22, 2)).toEqual(["CashOut Crew"]);
  });
  it("wraps at word boundaries", () => {
    expect(wrapLabel("Gold Coast Solar Fellowship", 18, 2)).toEqual(["Gold Coast Solar", "Fellowship"]);
  });
  it("cuts the last line with an ellipsis when it still doesn't fit", () => {
    expect(wrapLabel("Big Rig Academy Commercial Driving Apprenticeship Program", 16, 2)).toEqual([
      "Big Rig Academy",
      "Commercial Driv…", // 15 characters + the ellipsis fits the 16-character line
    ]);
  });
  it("three lines fit a long program name without cutting it", () => {
    expect(wrapLabel("Peer Support Specialist Scholarship", 19, 3)).toEqual(["Peer Support", "Specialist", "Scholarship"]);
  });
  it("cuts a single very long word", () => {
    expect(wrapLabel("Supercalifragilisticexpialidocious", 10, 2)).toEqual(["Supercali…"]);
  });
});

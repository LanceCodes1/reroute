import { describe, it, expect } from "vitest";
import { placeTooltip } from "@/lib/pathChart/tooltipPlacement";
import { motionMode } from "@/lib/pathChart/motionMode";
import { ifHiredNote } from "@/lib/pathChart/pathTypeNote";

// The tooltip lives inside the chart's scroll box, which clips on every side, so it must always fit inside it.
const box = { width: 800, height: 300 };
const tip = { width: 200, height: 80 };

describe("placeTooltip", () => {
  it("sits centered above the marker when there is room", () => {
    expect(placeTooltip({ x: 400, y: 200 }, box, tip)).toEqual({ left: 300, top: 108, side: "above" });
  });
  it("flips below a marker near the top", () => {
    expect(placeTooltip({ x: 400, y: 40 }, box, tip)).toEqual({ left: 300, top: 52, side: "below" });
  });
  it("clamps to the left edge", () => {
    expect(placeTooltip({ x: 30, y: 200 }, box, tip).left).toBe(4);
  });
  it("clamps to the right edge", () => {
    expect(placeTooltip({ x: 790, y: 200 }, box, tip).left).toBe(596);
  });
  it("when neither side fits, stays inside the box", () => {
    const short = { width: 800, height: 120 };
    const placed = placeTooltip({ x: 400, y: 60 }, short, tip);
    expect(placed.top).toBeGreaterThanOrEqual(4);
    expect(placed.top + tip.height).toBeLessThanOrEqual(120 - 4);
  });
  it("a tooltip wider than the box starts at the left padding", () => {
    expect(placeTooltip({ x: 100, y: 200 }, { width: 150, height: 300 }, tip).left).toBe(4);
  });
});

describe("motionMode", () => {
  it("server render and hydration are always 'pending', so both render the same markup", () => {
    expect(motionMode(false, null)).toBe("pending");
    expect(motionMode(false, true)).toBe("pending");
    expect(motionMode(false, false)).toBe("pending");
  });
  it("after mount, reduced motion shows the final chart with no animation", () => {
    expect(motionMode(true, true)).toBe("static");
  });
  it("after mount, no preference animates", () => {
    expect(motionMode(true, false)).toBe("animate");
    expect(motionMode(true, null)).toBe("animate");
  });
});

describe("ifHiredNote", () => {
  it("JOB paths skip the hire rate, so they say 'if hired'", () => {
    expect(ifHiredNote("JOB")).toBe("if hired");
  });
  it("other paths and unknown types get no note", () => {
    expect(ifHiredNote("PAID_PROGRAM")).toBeNull();
    expect(ifHiredNote("TRAINING")).toBeNull();
    expect(ifHiredNote(null)).toBeNull();
    expect(ifHiredNote(undefined)).toBeNull();
  });
});

import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { DURATION, EASE_OUT, PAGE_OFFSET_PX } from "@/lib/motion";

// Reroute 2.0 motion rules (docs/design/DESIGN-SYSTEM.md, section 7; docs/design/motion.md). Seconds.
describe("motion constants", () => {
  it("button hover and press: 100 to 160 ms", () => {
    expect(DURATION.fast).toBeGreaterThanOrEqual(0.1);
    expect(DURATION.fast).toBeLessThanOrEqual(0.16);
  });
  it("page transitions: 180 to 220 ms, at most 6 px of movement", () => {
    expect(DURATION.page).toBeGreaterThanOrEqual(0.18);
    expect(DURATION.page).toBeLessThanOrEqual(0.22);
    expect(PAGE_OFFSET_PX).toBeLessThanOrEqual(6);
  });
  it("landing route animation: 900 to 1,200 ms", () => {
    expect(DURATION.route).toBeGreaterThanOrEqual(0.9);
    expect(DURATION.route).toBeLessThanOrEqual(1.2);
  });
  it("Path Builder chart reveal: 400 to 600 ms", () => {
    expect(DURATION.chart).toBeGreaterThanOrEqual(0.4);
    expect(DURATION.chart).toBeLessThanOrEqual(0.6);
  });
  it("Ari status changes: 150 to 250 ms", () => {
    expect(DURATION.status).toBeGreaterThanOrEqual(0.15);
    expect(DURATION.status).toBeLessThanOrEqual(0.25);
  });
  it("uses one ease-out curve", () => {
    expect(EASE_OUT).toEqual([0.16, 1, 0.3, 1]);
  });
});

describe("page-enter CSS matches the constants", () => {
  const css = readFileSync("src/app/globals.css", "utf8");
  it("fades in over DURATION.page", () => {
    expect(css).toMatch(new RegExp(`\\.page-enter \\{\\s*animation: page-fade ${Math.round(DURATION.page * 1000)}ms `));
  });
  it("moves at most PAGE_OFFSET_PX", () => {
    const keyframes = css.slice(css.indexOf("@keyframes page-enter"));
    const offset = Number(/translateY\((\d+)px\)/.exec(keyframes)![1]);
    expect(offset).toBeLessThanOrEqual(PAGE_OFFSET_PX);
  });

  it("does not keep the animated transform after it ends (a leftover transform makes <main> the containing block of fixed bars)", () => {
    const at = css.indexOf("\n.page-enter {");
    const rule = css.slice(at, css.indexOf("\n}", at));
    expect(rule).not.toMatch(/\b(both|forwards)\b/);
    expect(rule).toMatch(/\bbackwards\b/); // backwards still hides the first frame, so nothing flashes
  });
});

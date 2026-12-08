import { describe, expect, it } from "vitest";
import { ROUTE_START, SCENE_SLIDE_PX, routeDrawn, sceneStyle } from "@/lib/story/storyMotion";

// U37: the landing story scenes (fade and slide like slides) and the route line that draws as you scroll.
// enter = 0 when the scene is below the screen, 1 once it has come in; exit = 0 while it is on screen, 1 once it has left.
describe("sceneStyle", () => {
  it("a scene on screen is fully shown, not moved", () => {
    expect(sceneStyle(1, 0, true)).toEqual({ opacity: 1, y: 0 });
  });

  it("a scene still below the screen is hidden and sits a little lower (it slides up as it comes in)", () => {
    expect(sceneStyle(0, 0, true)).toEqual({ opacity: 0, y: SCENE_SLIDE_PX });
  });

  it("a scene that has left the top is hidden and sits a little higher (it slides out upward)", () => {
    expect(sceneStyle(1, 1, true)).toEqual({ opacity: 0, y: -SCENE_SLIDE_PX });
  });

  it("fades in steadily as it comes in, and out steadily as it leaves", () => {
    const ins = [0, 0.25, 0.5, 0.75, 1].map((e) => sceneStyle(e, 0, true).opacity);
    const outs = [0, 0.25, 0.5, 0.75, 1].map((x) => sceneStyle(1, x, true).opacity);
    for (let i = 1; i < 5; i++) {
      expect(ins[i]).toBeGreaterThanOrEqual(ins[i - 1]);
      expect(outs[i]).toBeLessThanOrEqual(outs[i - 1]);
    }
  });

  it("starts leaving gently: still fully readable for the first part of the way out", () => {
    expect(sceneStyle(1, 0.2, true).opacity).toBe(1);
  });

  it("moves gently: never more than 48 px", () => {
    expect(SCENE_SLIDE_PX).toBeGreaterThan(0);
    expect(SCENE_SLIDE_PX).toBeLessThanOrEqual(48);
    for (const e of [0, 0.3, 1]) for (const x of [0, 0.6, 1]) expect(Math.abs(sceneStyle(e, x, true).y)).toBeLessThanOrEqual(SCENE_SLIDE_PX);
  });

  it("Reduce Motion, no JavaScript yet, or not animating: always fully shown, never moved", () => {
    for (const e of [0, 0.5, 1]) for (const x of [0, 0.5, 1]) expect(sceneStyle(e, x, false)).toEqual({ opacity: 1, y: 0 });
  });

  it("out-of-range or broken progress never hides the words", () => {
    expect(sceneStyle(-1, 0, true)).toEqual({ opacity: 0, y: SCENE_SLIDE_PX });
    expect(sceneStyle(2, -1, true)).toEqual({ opacity: 1, y: 0 });
    expect(sceneStyle(Number.NaN, Number.NaN, true)).toEqual({ opacity: 1, y: 0 });
  });
});

describe("routeDrawn", () => {
  it("shows a short start of the road at the top, and the whole road at the end", () => {
    expect(ROUTE_START).toBeGreaterThan(0);
    expect(ROUTE_START).toBeLessThan(0.2);
    expect(routeDrawn(0, true)).toBeCloseTo(ROUTE_START);
    expect(routeDrawn(1, true)).toBe(1);
  });

  it("draws steadily as you scroll", () => {
    const d = [0, 0.2, 0.4, 0.6, 0.8, 1].map((p) => routeDrawn(p, true));
    for (let i = 1; i < d.length; i++) expect(d[i]).toBeGreaterThan(d[i - 1]);
  });

  it("Reduce Motion or not animating: the whole road, drawn and still", () => {
    for (const p of [0, 0.5, 1]) expect(routeDrawn(p, false)).toBe(1);
  });

  it("clamps out-of-range and broken progress", () => {
    expect(routeDrawn(-3, true)).toBeCloseTo(ROUTE_START);
    expect(routeDrawn(7, true)).toBe(1);
    expect(routeDrawn(Number.NaN, true)).toBe(1);
  });
});

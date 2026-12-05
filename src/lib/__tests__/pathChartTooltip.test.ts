import { describe, it, expect } from "vitest";
import { tooltipReducer, type ActiveStop } from "@/lib/pathChart/tooltipState";

// A tap on a phone fires hover, focus and then click. Every one of them means "open", so none may close it.
const a: ActiveStop = { pathIndex: 0, month: 6 };
const b: ActiveStop = { pathIndex: 1, month: 12 };

describe("tooltipReducer", () => {
  it("open shows that marker's tooltip", () => {
    expect(tooltipReducer(null, { type: "open", target: a })).toEqual(a);
  });
  it("a tap's hover → focus → click sequence leaves it open (click sets, never toggles)", () => {
    let state: ActiveStop | null = null;
    state = tooltipReducer(state, { type: "open", target: a }); // mouseenter
    state = tooltipReducer(state, { type: "open", target: a }); // focus
    state = tooltipReducer(state, { type: "open", target: a }); // click
    expect(state).toEqual(a);
  });
  it("opening another marker switches to it", () => {
    expect(tooltipReducer(a, { type: "open", target: b })).toEqual(b);
  });
  it("close (tap outside, Esc, mouse leave) hides it", () => {
    expect(tooltipReducer(a, { type: "close" })).toBeNull();
  });
  it("close when already closed stays closed", () => {
    expect(tooltipReducer(null, { type: "close" })).toBeNull();
  });
});

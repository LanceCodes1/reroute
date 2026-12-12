import { describe, expect, it, vi } from "vitest";
import { ariPrefillNote, copilotDisabled } from "../flags";
import { allowedHref, backAct, runAct, starterChips } from "../browser";

describe("off switch and prefill", () => {
  it("ARI_COPILOT_DISABLED=1 only", () => {
    expect(copilotDisabled("1")).toBe(true);
    for (const v of [undefined, "", "0", "true", "yes"]) expect(copilotDisabled(v)).toBe(false);
  });
  it("the /ari?q= note: first value, no control characters, 300 characters", () => {
    expect(ariPrefillNote("I need money this week")).toBe("I need money this week");
    expect(ariPrefillNote(["a", "b"])).toBe("a");
    expect(ariPrefillNote(undefined)).toBe("");
    expect(ariPrefillNote(`hi\u0000\nthere${"x".repeat(400)}`).length).toBeLessThanOrEqual(300);
    expect(ariPrefillNote("a\u0000b")).toBe("a b");
  });
});

describe("allowedHref (the browser re-checks what the server sent)", () => {
  it.each(["/programs", "/compare?ids=a,b", "/stack?ids=a,b", "/routes", "/flyer-drop", "/ari?ids=a,b&q=hi", "/programs/prog-x"])("allows %s", (h) => {
    expect(allowedHref(h)).toBe(true);
  });
  it.each(["https://evil.example", "//evil.example", "/navigator", "/sign-in", "/about", "javascript:alert(1)", "/programs/../navigator", "", null, 5])("refuses %j", (h) => {
    expect(allowedHref(h as never)).toBe(false);
  });
});

describe("runAct / backAct", () => {
  it("sets picks and navigates; Back restores picks and returns", () => {
    const setPicks = vi.fn();
    const push = vi.fn();
    const undo = runAct({ label: "Open Compare", doing: "Ari is opening Compare…", href: "/compare?ids=a,b", picks: ["a", "b"] }, { from: "/programs", currentPicks: ["x"], setPicks, push });
    expect(setPicks).toHaveBeenCalledWith(["a", "b"]);
    expect(push).toHaveBeenCalledWith("/compare?ids=a,b");
    expect(undo).toEqual({ fromHref: "/programs", prevPicks: ["x"], changedPicks: true, navigated: true });
    const set2 = vi.fn();
    const push2 = vi.fn();
    backAct(undo!, { setPicks: set2, push: push2 });
    expect(set2).toHaveBeenCalledWith(["x"]);
    expect(push2).toHaveBeenCalledWith("/programs");
  });
  it("a picks-only action stays put", () => {
    const push = vi.fn();
    const undo = runAct({ label: "Select programs", doing: "x", href: null, picks: ["a"] }, { from: "/programs", currentPicks: [], setPicks: vi.fn(), push });
    expect(push).not.toHaveBeenCalled();
    expect(undo).toMatchObject({ navigated: false, changedPicks: true });
  });
  it("a bad href is never followed", () => {
    const push = vi.fn();
    expect(runAct({ label: "x", doing: "x", href: "https://evil.example", picks: null }, { from: "/programs", currentPicks: [], setPicks: vi.fn(), push })).toBeNull();
    expect(push).not.toHaveBeenCalled();
  });
});

describe("starterChips: something useful to tap on each page", () => {
  it.each(["browse", "program", "compare", "stack", "routes", "flyer"] as const)("%s has 2-3 chips", (k) => {
    const c = starterChips(k);
    expect(c.length).toBeGreaterThanOrEqual(2);
    expect(c.length).toBeLessThanOrEqual(3);
  });
});

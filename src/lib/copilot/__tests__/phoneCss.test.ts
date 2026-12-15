import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { keyboardInset, watchKeyboard } from "../keyboardInset";

// Phone fix pass (Lance, Dec 14, real iPhone): iOS zooms the page when a field is under 16 px, which pushed the Ari sheet off the right edge.
// Fields are 16 px on phones, the sheet is capped near 40% of the screen, and the bottom nav gets out of the keyboard's way.
const read = (p: string) => readFileSync(path.join(process.cwd(), p), "utf8");
const globals = read("src/app/globals.css");
const ari = read("src/components/AriCopilot.css");
const shell = read("src/components/AppShell.tsx");

describe("phone fix CSS", () => {
  it("every text field is 16px below md (no iOS focus zoom)", () => {
    expect(globals).toMatch(/@media \(max-width: 767\.98px\)\s*\{[^}]*(input|textarea)[^}]*\{[^}]*font-size:\s*16px/);
  });
  it("the sheet is capped near 40dvh on phones", () => {
    expect(ari).toMatch(/@media \(max-width: 767\.98px\)[^@]*\.ari-copilot-bubble\s*\{[^}]*max-height:[^;]*40dvh/);
  });
  it("the phone bottom nav is marked so it can hide while a field has focus, and it does", () => {
    expect(shell).toMatch(/data-phone-nav/);
    expect(globals).toMatch(/:focus\)[^{]*\[data-phone-nav\]\s*\{\s*display:\s*none/);
  });
});

describe("keyboardInset", () => {
  it("is 0 with no visual viewport or when nothing covers the page", () => {
    expect(keyboardInset(844, null)).toBe(0);
    expect(keyboardInset(844, { height: 844, offsetTop: 0 })).toBe(0);
  });
  it("ignores small browser-chrome changes", () => {
    expect(keyboardInset(844, { height: 810, offsetTop: 0 })).toBe(0);
  });
  it("is the covered part when the keyboard is up, counting a panned viewport", () => {
    expect(keyboardInset(844, { height: 508, offsetTop: 0 })).toBe(336);
    expect(keyboardInset(844, { height: 508, offsetTop: 100 })).toBe(236);
  });
});

// A fake visualViewport: an EventTarget with a settable height and offsetTop.
function fakeVV(height: number, offsetTop = 0) {
  const vv = Object.assign(new EventTarget(), { height, offsetTop });
  return vv;
}
describe("watchKeyboard (the sheet's bottom follows the keyboard)", () => {
  it("reports the covered height now, then again on every visualViewport resize and scroll", () => {
    const vv = fakeVV(844);
    const seen: number[] = [];
    const stop = watchKeyboard({ innerHeight: 844 }, vv, (n) => seen.push(n));
    expect(seen).toEqual([0]);
    vv.height = 508; // keyboard opens
    vv.dispatchEvent(new Event("resize"));
    vv.offsetTop = 60; // iOS pans the page to keep the field in view
    vv.dispatchEvent(new Event("scroll"));
    vv.height = 844;
    vv.offsetTop = 0; // keyboard closes
    vv.dispatchEvent(new Event("resize"));
    expect(seen).toEqual([0, 336, 276, 0]);
    stop();
    vv.height = 400;
    vv.dispatchEvent(new Event("resize"));
    expect(seen.length, "no more updates after unsubscribe").toBe(4);
  });
  it("does nothing without a visualViewport", () => {
    const seen: number[] = [];
    watchKeyboard({ innerHeight: 800 }, null, (n) => seen.push(n))();
    expect(seen).toEqual([]);
  });
});

describe("the sheet sits above all page chrome and is opaque", () => {
  it("is z-index 60 while open (the header and More sheet are 50, the nav 40, the Compare bar 30) with a plain opaque fallback before color-mix", () => {
    expect(ari).toMatch(/\.ari-copilot\[data-open="true"\]\s*\{[^}]*z-index:\s*60/);
    expect(ari).toMatch(/\.ari-copilot-bubble\s*\{[^}]*background:\s*var\(--card\);[^}]*background:\s*color-mix/);
  });
  it("hides the spark while the sheet is open and pins the sheet to the keyboard", () => {
    expect(ari).toMatch(/\.ari-copilot\[data-open="true"\] \.ari-copilot-spark\s*\{[^}]*visibility:\s*hidden/);
    expect(ari).toMatch(/\.ari-copilot\[data-kb="true"\][^{]*\{[^}]*bottom:\s*var\(--cp-kb\)/);
  });
  it("the nav stays out while the sheet is open, focused or not", () => {
    expect(ari).toMatch(/body:has\(\.ari-copilot\[data-open="true"\]\) \[data-phone-nav\]\s*\{\s*display:\s*none/);
  });
  it("the text box has one focus ring, touching its border, no gap", () => {
    expect(ari).toMatch(/\.ari-copilot-input:focus-visible\s*\{[^}]*outline:\s*2px solid var\(--focus\);[^}]*outline-offset:\s*0/);
  });
});

describe("sheet items never squeeze into each other, and the page guide gets out of the sheet's way", () => {
  const tsx = read("src/components/AriCopilot.tsx");
  it("every item in the reply scroll area keeps its height (shrink-0), so only the area scrolls", () => {
    const area = tsx.slice(tsx.indexOf("data-copilot-scroll"), tsx.indexOf("<form"));
    expect(area).toMatch(/role="status"[^>]*className="[^"]*shrink-0/);
    expect(area).toMatch(/Back[\s\S]*?<\/button>/);
    for (const m of area.matchAll(/<(button|ul)\b[^>]*?className="([^"]*)"/g)) expect(m[2], `${m[1]} keeps its height`).toMatch(/\bshrink-0\b/);
  });
  it("the page guide button is hidden while the sheet is open", () => {
    expect(read("src/components/PageGuide.tsx")).toMatch(/data-page-guide/);
    expect(ari).toMatch(/body:has\(\.ari-copilot\[data-open="true"\]\) \[data-page-guide\]\s*\{[^}]*visibility:\s*hidden/);
  });
});

describe("keyboard up: the sheet may use about 90% of the room above the keyboard", () => {
  it("has its own cap, after the 40dvh rule, measured from the keyboard's top", () => {
    const m = ari.match(/\.ari-copilot\[data-kb="true"\] \.ari-copilot-bubble\s*\{[^}]*max-height:\s*calc\(\(100dvh - var\(--cp-kb\)\) \* 0\.9\)/);
    expect(m).not.toBeNull();
    expect(ari.indexOf(m![0])).toBeGreaterThan(ari.indexOf("max(40dvh, 15rem)"));
  });
});

import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { keyboardInset } from "../keyboardInset";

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

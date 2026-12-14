import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { StackBuilder } from "@/components/StackBuilder";

// Round 2, part C (Lance, Dec 8): the Ari page and Build my stack. Source checks for the markup rules; the browser specs
// (e2e/r2-ari.spec.ts) check real order, looks, contrast and keyboard.
const panel = readFileSync("src/components/AskAriPanel.tsx", "utf8");
const page = readFileSync("src/app/ari/page.tsx", "utf8");
const signedIn = panel.slice(panel.indexOf('mode === "signed-in" && ('), panel.indexOf('<div aria-live="polite">'));
const signedOut = panel.slice(panel.indexOf('mode === "signed-out" && ('), panel.indexOf('mode === "signed-in" && ('));

describe("1. signed-in order: 3 quick questions, then the note, then one Ask Ari button", () => {
  const at = (s: string) => signedIn.indexOf(s);
  it("the questions come first, then the note, then the button", () => {
    expect(at("{taps}")).toBeGreaterThan(-1);
    expect(at("{taps}")).toBeLessThan(at("ari-note"));
    expect(at("ari-note")).toBeLessThan(at('type="submit"'));
  });
  it("the questions are open (no folded details) and say they're optional", () => {
    expect(signedIn).not.toMatch(/<details/);
    expect(signedIn).toMatch(/Answer 3 quick questions \(optional\)/);
  });
  it("one form, one submit button, so one ask sends both", () => {
    expect(signedIn.match(/<form\b/g)).toHaveLength(1);
    expect(signedIn.match(/type="submit"/g)).toHaveLength(1);
  });
  it("signed out keeps its two cards", () => {
    expect(signedOut).toMatch(/<AriSignInCard/);
    expect(signedOut).toMatch(/ARI_QUICK_TITLE/);
    expect(signedOut).toMatch(/\{taps\}/);
  });
});

describe("2. program chips say where they came from, and look like labels", () => {
  it("one plain line: picked or example", () => {
    expect(page).toContain("The programs you picked");
    expect(page).toContain("Showing an example. Pick your own with Choose programs."); // Changed Dec 14, 2026 (radar sweep Dec 14, Lance approved)
  });
  it("the chips are flat labels: no pill outline, no card fill, no shadow", () => {
    const chip = /<li key=\{p\.id\} className="([^"]*)"/.exec(page)![1];
    expect(chip).not.toMatch(/rounded-full|\bborder\b|shadow|lift|hover:|cursor-pointer/);
    expect(chip).toMatch(/bg-muted/);
  });
});

// Hallmark fixes (Lance, Dec 11, item 4 "Ari's card uses the violet Ari look"): the note moved from the heading color to
// Ari's violet (AA in both modes). Logged in docs/logs/hallmark-fixes.md. Still centered, still no box.
describe("3. the explainer note is plain centered text in Ari's violet", () => {
  const note = /<p className="([^"]*)">\s*Ari is an AI explainer, not a case manager\./.exec(panel)![1];
  it("centered, Ari's violet, no box", () => {
    expect(note).toMatch(/\btext-center\b/);
    expect(note).toMatch(/\btext-ari-violet\b/);
    expect(note).not.toMatch(/\bborder\b|\bbg-|\bpx-|\bpy-|w-fit|rounded/);
  });
});

describe("4. the Ari card is roomy and symmetric with a soft colored shadow; only clickable things lift", () => {
  const card = /<section\s+aria-labelledby="ari-panel-title"\s+className="([^"]*)"/.exec(panel)![1];
  it("equal padding on all sides, roomier than before, the 24 px radius of the landing's Meet Ari panel", () => {
    expect(card).toMatch(/\bp-6\b/);
    expect(card).toMatch(/\bsm:p-8\b/);
    expect(card).toMatch(/rounded-\[24px\]/);
    expect(card).not.toMatch(/\bp[xytblr]-\d/);
  });
  // Hallmark fixes (Lance, Dec 11, item 4): the glow is Ari's violet, not teal. Logged in docs/logs/hallmark-fixes.md.
  it("a soft colored shadow (Ari's violet) over the card shadow, and it never lifts", () => {
    expect(card).toMatch(/shadow-\[var\(--shadow-card\),[^\]]*var\(--ari-glow\)/);
    expect(card).not.toMatch(/\blift|hover:/);
  });
});

describe("5. Build my stack uses the site's own card style with a soft amber glow", () => {
  const html = renderToStaticMarkup(createElement(StackBuilder, { options: [] }));
  const fieldsets = [...html.matchAll(/<fieldset([^>]*)>/g)].map((m) => m[1]);
  const src = readFileSync("src/components/StackBuilder.tsx", "utf8");
  const result = /<article aria-labelledby="stack-result" className="([^"]*)"/.exec(src)![1];
  it("both program panels and the result: card fill, hairline border, soft amber glow, no light-blue edge", () => {
    expect(fieldsets).toHaveLength(2);
    for (const attrs of [...fieldsets, ` className="${result}"`]) {
      expect(attrs).toMatch(/\bbg-card\b/);
      expect(attrs).toMatch(/shadow-\[var\(--shadow-card\),[^\]]*rgb\(255_191_71/);
      expect(attrs).not.toMatch(/stack-panel|border-2|teal|violet|8b7cf6/);
      expect(attrs).not.toMatch(/\blift/);
    }
  });
  it("same roomy padding, and steps 1 and 2 stay", () => {
    for (const attrs of fieldsets) expect(attrs).toMatch(/\bp-6\b.*\bsm:p-8\b/);
    expect(html).toMatch(/data-step="1"[^>]*>1</);
    expect(html).toMatch(/data-step="2"[^>]*>2</);
  });
});

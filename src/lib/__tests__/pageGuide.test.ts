import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { GUIDE_BUTTON_LABEL, GUIDE_CLOSE_LABEL, GUIDE_TITLE, GUIDES, guideFor } from "@/lib/guide";

// Page guide (Round 2): "Show me how" on Browse, Compare, Ask Ari, Build my stack and Sample routes. One steps file per
// page; the shell picks it by route. Every control a step names must really be on that page (checked in its source).
// Changed Dec 9, 2026 (Lance asked for "Show me how" on /navigator): Admin · Navigator is the sixth page with a guide.
const PAGES = ["/programs", "/compare", "/ari", "/stack", "/routes", "/navigator"];

describe("guideFor (which page gets a guide)", () => {
  it("each of the six pages has its own guide", () => {
    for (const path of PAGES) expect(guideFor(path)?.path, path).toBe(path);
    expect(new Set(PAGES.map((p) => guideFor(p))).size).toBe(6);
  });

  it("Compare and Ask Ari have steps for when nothing is picked (the review found the full steps named missing buttons)", () => {
    expect(guideFor("/compare")?.empty).toBeTruthy();
    expect(guideFor("/ari")?.empty).toBeTruthy();
  });

  it("only those pages, on the whole path: no guide on a program page, the landing, About, or Admin's sub-pages", () => {
    for (const path of ["/", "/programs/prog-cashout-crew", "/about", "/about/creator", "/navigator/programs/new", "/whats-next", "/programsx", "/compare/x"]) {
      expect(guideFor(path), path).toBeNull();
    }
  });

  it("the button and the close button use Lance's words", () => {
    expect(GUIDE_BUTTON_LABEL).toBe("Show me how");
    expect(GUIDE_CLOSE_LABEL).toBe("Got it");
    expect(GUIDE_TITLE).toBe("How this page works");
  });
});

describe.each(GUIDES.map((g) => [g.path, g] as const))("guide for %s", (_path, guide) => {
  const sources = guide.sources.map((f) => readFileSync(f, "utf8")).join("\n");

  it("has 2 or 3 short steps in plain words (no percent, no jargon)", () => {
    expect(guide.steps.length).toBeGreaterThanOrEqual(2);
    expect(guide.steps.length).toBeLessThanOrEqual(3);
    for (const step of guide.steps) {
      const words = step.parts.map((p) => p.text).join("");
      expect(words.length, words).toBeLessThanOrEqual(110);
      expect(words).not.toMatch(/%|click|URL|session|tab key/i);
    }
  });

  it("every control a step points to is a real label on that page", () => {
    const named = guide.steps.flatMap((s) => s.parts.filter((p) => p.control).map((p) => p.text));
    expect(named.length).toBeGreaterThan(0);
    for (const label of named) expect(sources, `"${label}" not found in ${guide.sources.join(", ")}`).toContain(label);
  });

  it("when a page can be empty (nothing picked), its other steps also name real labels", () => {
    if (!guide.empty) return;
    expect(guide.empty.whenMissing).toMatch(/^#|^\[/);
    expect(guide.empty.steps.length).toBeGreaterThanOrEqual(2);
    expect(guide.empty.steps.length).toBeLessThanOrEqual(3);
    const named = guide.empty.steps.flatMap((s) => s.parts.filter((p) => p.control).map((p) => p.text));
    for (const label of named) expect(sources, label).toContain(label);
  });

  it("sits in the page's own column (width and title offset are set)", () => {
    expect(guide.frame.width).toMatch(/^max-w-/);
    expect(guide.frame.top).toMatch(/^md:pt-\d$/);
  });
});

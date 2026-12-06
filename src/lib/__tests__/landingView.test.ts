import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import LandingPage from "@/app/page";
import { EXAMPLE_COMPARE_HREF } from "@/lib/siteLinks";

// Landing facelift (U23 part 1): one primary action, one secondary action, three steps, the is/isn't folded away.
const html = renderToStaticMarkup(createElement(LandingPage));
const text = html.replace(/<[^>]*>/g, " ").replace(/&#x27;/g, "'").replace(/&quot;/g, '"').replace(/\s+/g, " ");
const count = (re: RegExp) => (html.match(re) ?? []).length;
const at = (s: string) => {
  const i = text.indexOf(s);
  expect(i, s).toBeGreaterThanOrEqual(0);
  return i;
};

describe("landing page", () => {
  it("keeps the headline (the only h1) and the Sample data label", () => {
    expect(count(/<h1[ >]/g)).toBe(1);
    expect(html).toMatch(/<h1[^>]*>\s*See where paid programs actually lead\.\s*<\/h1>/);
    expect(text).toContain("Sample data, not real opportunities.");
  });

  it("has ONE primary button 'Explore programs' and ONE secondary action 'See an example comparison'", () => {
    const links = [...html.matchAll(/<a[^>]*href="([^"]*)"[^>]*>([\s\S]*?)<\/a>/g)].map((m) => [m[1], m[2].replace(/<[^>]*>/g, "").trim()]);
    const explore = links.filter(([, t]) => t === "Explore programs");
    expect(explore).toEqual([["/programs", "Explore programs"]]);
    expect(links.filter(([, t]) => t === "See an example comparison")).toEqual([[EXAMPLE_COMPARE_HREF, "See an example comparison"]]);
    expect(text).not.toContain("Browse programs");
    expect(text).not.toContain("See three sample routes");
  });

  it("the primary button is the 52/56 px amber action; the secondary is the outline action", () => {
    expect(html).toMatch(/<a[^>]*bg-action[^>]*h-14[^>]*>\s*Explore programs/);
    expect(html).toMatch(/<a[^>]*border-edge[^>]*>\s*See an example comparison/);
  });

  it("shows three steps in order, then the 'No rankings' line", () => {
    const order = ["Know what it pays.", "See where it leads.", "Make your own choice.", "No rankings. No pressure. You decide."].map(at);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
    const steps = html.slice(html.indexOf("<ol"), html.indexOf("</ol>"));
    expect((steps.match(/<li[ >]/g) ?? []).length).toBe(3);
  });

  it("drops the old point cards", () => {
    for (const old of ["Pay first, outcomes right next to it.", "No scores. You decide.", "Ask Ari to explain the numbers in plain words."]) {
      expect(text).not.toContain(old);
    }
  });

  it("folds the is / isn't into an expandable section that is closed at first, with the same words", () => {
    const d = html.slice(html.indexOf("<details"), html.indexOf("</details>"));
    expect(d).not.toContain(" open");
    expect(d).toMatch(/<summary/);
    for (const line of [
      "What Reroute is, and isn't",
      "Reroute is",
      "Reroute isn't",
      "A way to compare paid programs by where people actually ended up.",
      "Pay shown first, in the unit the program uses.",
      "All sample data. None of these are real opportunities.",
      "Not a job board. You can't apply here.",
      "Not a ranking. No scores, no \"best program.\"",
      "Ari explains the numbers but doesn't pick for you.",
    ]) {
      expect(d.replace(/<[^>]*>/g, " ").replace(/&#x27;/g, "'").replace(/&quot;/g, '"').replace(/\s+/g, " "), line).toContain(line);
    }
  });

  it("keeps the road image and the footer links", () => {
    expect(html).toContain("night-road");
    expect(html).toContain('href="/about"');
    expect(html).toContain('href="/navigator"');
    expect(text).toContain("Built by Lance Gonzalez");
  });

  it("is dark and shows no percentages", () => {
    expect(html.startsWith('<div class="dark')).toBe(true);
    expect(text).not.toContain("%");
  });
});

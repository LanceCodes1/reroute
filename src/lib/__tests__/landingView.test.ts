import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import LandingPage from "@/app/page";
import { EXAMPLE_COMPARE_HREF } from "@/lib/siteLinks";

// Landing facelift (U23 part 1): one primary action, one secondary action, three steps, the isn't strip (the fold was removed in Round 3).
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

  // Changed Dec 8, 2026 (U41 item 1, Lance approved): the three steps became the road's four stops. Same promise: the
  // steps are in order in one ordered list, then the "No rankings" line.
  it("shows the road's four stops in order, then the 'No rankings' line", () => {
    const order = [
      "See what each program pays.",
      "Put two or three side by side.",
      "Get the trade-offs in plain words.",
      "See your money month by month.",
      "No rankings. No pressure. You decide.",
    ].map(at);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
    const steps = html.slice(html.indexOf("<ol"), html.indexOf("</ol>"));
    expect((steps.match(/<li[ >]/g) ?? []).length).toBe(4);
  });

  it("drops the old point cards", () => {
    for (const old of ["Pay first, outcomes right next to it.", "No scores. You decide.", "Ask Ari to explain the numbers in plain words."]) {
      expect(text).not.toContain(old);
    }
  });

  // Round 3 (Lance approved, Dec 9): was "folds the is / isn't into an expandable section, closed at first". The fold is gone;
  // the strip shows the three "isn't" lines, always visible, in a list with no <details> anywhere.
  it("has no fold; the isn't strip lists its three lines, always visible", () => {
    expect(html).not.toContain("<details");
    expect(html).not.toContain("<summary");
    const m = html.match(/<ul[^>]*aria-label="What Reroute isn&#x27;t"[^>]*>([\s\S]*?)<\/ul>/);
    expect(m).not.toBeNull();
    const items = [...m![1].matchAll(/<li[^>]*>([\s\S]*?)<\/li>/g)].map((x) => x[1].replace(/<[^>]*>/g, "").replace(/&#x27;/g, "'"));
    expect(items).toEqual(["Not a job board", "Doesn't rank or pick for you", "Not a case manager"]);
  });

  // Changed Dec 8, 2026 (U41 item 1, Lance approved): the public "Admin · Navigator sign-in" footer link is removed, so the
  // footer now must NOT link to /navigator (Admin stays reachable at /navigator and in the app menu for admins).
  // Changed Dec 8, 2026 (hero art, Lance's earlier OK for hero art checks; flagged for his OK again): the drawn road
  // ("night-road") is replaced by his approved road picture. Same promise, stronger: the hero shows the real road
  // art, mobile and desktop versions. Readability over it is checked in e2e/landing-hero-art.spec.ts.
  it("keeps the road image and the footer links, with no public Admin link", () => {
    expect(html).toMatch(/<source[^>]*media="\(min-width: 768px\)"[^>]*reroute-hero-desktop/);
    expect(html).toMatch(/<img[^>]*reroute-hero-mobile/);
    expect(html).toContain('href="/about"');
    expect(html).not.toContain('href="/navigator"');
    expect(text).toContain("Built by Lance Gonzalez");
  });

  it("is dark and shows no percentages", () => {
    expect(html.startsWith('<div class="dark')).toBe(true);
    expect(text).not.toContain("%");
  });
});

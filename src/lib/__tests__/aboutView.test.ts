import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { AboutView, ABOUT_SECTIONS } from "@/components/AboutView";
import { EXAMPLE_COMPARE_HREF } from "@/lib/siteLinks";

// Rendered text with tags removed and HTML entities decoded, so Lance's copy can be matched word for word.
const raw = renderToStaticMarkup(createElement(AboutView));
const html = raw;
const text = raw
  .replace(/<[^>]*>/g, " ")
  .replace(/&#x27;/g, "'")
  .replace(/&amp;/g, "&")
  .replace(/&quot;/g, '"')
  .replace(/\s+/g, " ");
const count = (re: RegExp) => (html.match(re) ?? []).length;
const section = (key: string) => {
  const start = html.indexOf(`data-section="${key}"`);
  const next = ABOUT_SECTIONS.map((k) => html.indexOf(`data-section="${k}"`)).filter((i) => i > start);
  return html.slice(start, next.length ? Math.min(...next) : undefined);
};

describe("AboutView", () => {
  // Changed Dec 8, 2026 (U43, Lance approved label-location changes): the label moved from the page into the app header,
  // which shows it on every app page (appFrame.test.ts proves that). The page must not repeat it.
  it("is labeled Sample data by the app header, not by a copy of its own", () => {
    expect(html).not.toContain("Sample data, not real opportunities.");
  });

  it("has one h1, 'Why Reroute', and one h2 per section after Why", () => {
    expect(count(/<h1[ >]/g)).toBe(1);
    expect(html).toMatch(/<h1[^>]*>Why Reroute<\/h1>/);
    expect(count(/<h2[ >]/g)).toBe(ABOUT_SECTIONS.length - 1);
  });

  it("renders the sections in order", () => {
    expect(ABOUT_SECTIONS).toEqual(["why", "who", "how", "isnt", "ari"]);
    const at = ABOUT_SECTIONS.map((key) => html.indexOf(`data-section="${key}"`));
    expect(at.every((i) => i >= 0)).toBe(true);
    expect([...at].sort((a, b) => a - b)).toEqual(at);
  });

  it("keeps Lance's copy word for word", () => {
    for (const line of [
      "Time is currency. See where the road goes before you spend yours.",
      "Time keeps moving, and none of us gets it back. However it was spent inside, it doesn't have to decide the road we take outside. So when we come home, every step and every route matters. Most of us need money right out the gate, and it's easy to bounce from one stipend program to the next without knowing which ones actually lead somewhere. Reroute was built to show you where each road goes, from the people who walked it before you to the people who'll walk it after you, so you can pick the one that's worth your time.",
      "Reroute is for anyone coming home, from the first week out through the first year. In the early weeks, when you're sorting out parole, housing, an ID and a phone all at once and program deadlines won't wait, it helps you choose fast and choose well. A few months in, when you're ready to get serious about what's next, it helps you pick the program that builds on the last one. It's also for the navigators and case managers helping people make those calls.",
      "See paid programs in LA County: what they pay, how long they run, and what they lead to.",
      "Put two or three side by side and see where people who went before you actually landed.",
      "Lay out your road month by month, and ask Ari what the numbers mean.",
      "Reroute shows where roads have led, not where yours will. It doesn't replace your navigator, case manager, or parole officer. No program pays to be listed. The programs and stories here are sample data for now.",
      "Ari is your guide. Ask anything about the programs you're comparing, and Ari helps you weigh them using the numbers on the page, or tells you when it doesn't know.",
      "Stuck between programs? Get with Ari and reroute.",
    ]) {
      expect(text, line.slice(0, 40)).toContain(line);
    }
    expect(text).not.toContain("using the real data");
  });

  it("uses sentence-case headings", () => {
    for (const h of ["Who it's for", "How it works", "What it isn't", "Ari"]) expect(text).toContain(h);
  });

  // U35 (Lance approved this change, Dec 7): the dashed screenshot placeholders are gone, with no empty space left.
  it("shows three numbered road cards in order, with no placeholder boxes", () => {
    const how = section("how");
    expect(how).toContain("<ol");
    expect((how.match(/<li[ >]/g) ?? []).length).toBe(3);
    const titles = [...how.matchAll(/<h3[^>]*>([^<]+)<\/h3>/g)].map((m) => m[1]);
    expect(titles).toEqual(["Browse", "Compare", "Map it out"]);
    const badges = [...how.matchAll(/data-road-step="(\d)"/g)].map((m) => m[1]);
    expect(badges).toEqual(["1", "2", "3"]);
    expect(how).not.toContain("data-screenshot-placeholder");
    expect(how).not.toContain("border-dashed");
    expect(how).not.toContain("mt-auto"); // nothing pushed down to leave a gap
  });

  it("puts the dashed road line in the server HTML, so it shows before any script runs", () => {
    const how = section("how");
    expect(how).toContain("<svg");
    expect(how).toContain("stroke-dasharray");
  });

  it("links the closing line to the example comparison", () => {
    const ari = section("ari");
    expect(ari).toMatch(new RegExp(`<a[^>]*href="${EXAMPLE_COMPARE_HREF.replace(/[?]/g, "\\?")}"[^>]*>Stuck between programs\\? Get with Ari and reroute\\.</a>`));
  });

  it("has no placeholders, percentages, program or organization names left", () => {
    expect(html).not.toContain("[LANCE");
    expect(text).not.toMatch(/CashOut|Ridgeline|Next Level|of \d+ reported|%/);
  });

  // U23 part 1: same words, new tokens (Card primitive, type scale, 48 px closing link).
  it("uses the design-system type scale: h1 28/36, h2 22/26", () => {
    expect(html).toMatch(/<h1[^>]*text-\[28px\][^>]*md:text-\[36px\][^>]*>Why Reroute<\/h1>/);
    for (const m of html.matchAll(/<h2[^>]*>/g)) {
      expect(m[0]).toContain("text-[22px]");
      expect(m[0]).toContain("md:text-[26px]");
    }
  });

  it("the road cards are Card primitives (20 px radius), and the step number badges are amber with a dark number", () => {
    const how = section("how");
    expect((how.match(/rounded-\[20px\]/g) ?? []).length).toBe(3);
    expect(how).toMatch(/data-road-step="1"[^>]*bg-action[^>]*text-action-foreground/);
  });

  it("the closing link is at least 48 px tall", () => {
    expect(section("ari")).toMatch(/<a[^>]*min-h-12/);
  });

  // U19 (Lance, Dec 6): a quiet text link at the bottom of About to the creator page. Added test; nothing above changed.
  it("ends with a quiet 'Meet the creator →' link to /about/creator, after the last section", () => {
    expect(html).toMatch(/<a[^>]*href="\/about\/creator"[^>]*>Meet the creator →<\/a>/);
    expect(html.indexOf('href="/about/creator"')).toBeGreaterThan(html.indexOf("Stuck between programs?"));
    const tag = html.match(/<a[^>]*href="\/about\/creator"[^>]*>/)?.[0] ?? "";
    expect(tag).toContain("text-muted-foreground");
  });
});

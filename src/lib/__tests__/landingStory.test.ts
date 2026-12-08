import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import LandingPage from "@/app/page";
import { SEED_PROGRAMS, SEED_REPORTS } from "@/data/seedData";
import { landingPreview } from "@/lib/landingPreview";
import { EXAMPLE_COMPARE_HREF, ROUTES_HREF } from "@/lib/siteLinks";

// U37: the cinematic landing. This is the HTML a visitor gets before any JavaScript runs.
const html = renderToStaticMarkup(createElement(LandingPage));
const clean = (s: string) => s.replace(/<[^>]*>/g, " ").replace(/&#x27;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, "&").replace(/\s+/g, " ");
const text = clean(html);

// Each scene's HTML, from its opening <section data-scene="…"> to the next scene (or the end of <main>).
const SCENES = ["hero", "problem", "how", "preview", "start"] as const;
function scene(name: (typeof SCENES)[number]): string {
  const start = html.indexOf(`data-scene="${name}"`);
  expect(start, name).toBeGreaterThan(-1);
  const next = SCENES.slice(SCENES.indexOf(name) + 1)
    .map((n) => html.indexOf(`data-scene="${n}"`))
    .find((i) => i > -1);
  return html.slice(start, next ?? html.indexOf("</main>"));
}
const mainButtons = (h: string) => [...h.matchAll(/<a[^>]*class="[^"]*\bbg-action\b[^"]*"[^>]*>([\s\S]*?)<\/a>/g)].map((m) => clean(m[1]).trim());

describe("landing story: five full-screen scenes", () => {
  it("in order: hero, the problem, how it works, a compare preview, a final call to action", () => {
    const at = SCENES.map((n) => html.indexOf(`data-scene="${n}"`));
    expect(at.every((i) => i > -1)).toBe(true);
    expect([...at].sort((a, b) => a - b)).toEqual(at);
    expect((html.match(/data-scene="/g) ?? []).length).toBe(5);
  });

  it("each scene is a labelled section at least one screen tall, and snaps gently to its top", () => {
    for (const n of SCENES) {
      const open = /^data-scene="[^"]*"[^>]*>/.exec(scene(n))![0];
      const tag = html.slice(html.lastIndexOf("<section", html.indexOf(`data-scene="${n}"`)), html.indexOf(open) + open.length);
      expect(tag, n).toMatch(/^<section/);
      expect(tag, n).toMatch(/aria-labelledby="[^"]+"/);
      expect(tag, n).toMatch(/\bstory-scene\b/);
      expect(tag, n).toMatch(/min-h-(\[[^\]]*svh[^\]]*\]|svh)/);
    }
  });

  it("one h1 (the hero), and one h2 per other scene", () => {
    expect((html.match(/<h1[ >]/g) ?? []).length).toBe(1);
    expect(scene("hero")).toMatch(/<h1[ >]/);
    for (const n of ["problem", "how", "preview", "start"] as const) expect((scene(n).match(/<h2[ >]/g) ?? []).length, n).toBeGreaterThanOrEqual(1);
  });

  it("exactly one main (amber) button per scene", () => {
    expect(mainButtons(scene("hero"))).toEqual(["Explore programs"]);
    expect(mainButtons(scene("problem"))).toEqual(["See sample routes"]);
    expect(mainButtons(scene("how"))).toEqual(["Why we built Reroute"]);
    expect(mainButtons(scene("preview"))).toEqual(["Open this comparison"]);
    expect(mainButtons(scene("start"))).toEqual(["Find a paid program"]);
  });

  it("the main buttons go to the right places", () => {
    const href = (label: string) => new RegExp(`<a[^>]*href="([^"]*)"[^>]*>\\s*${label}`).exec(html)?.[1]?.replace(/&amp;/g, "&");
    expect(href("Explore programs")).toBe("/programs");
    expect(href("See sample routes")).toBe(ROUTES_HREF);
    expect(href("Why we built Reroute")).toBe("/about");
    expect(href("Open this comparison")).toBe(EXAMPLE_COMPARE_HREF);
    expect(href("Find a paid program")).toBe("/programs");
  });

  // Changed Dec 8, 2026 (U41 item 1, Lance approved): the three steps' words became the road's four stops' words.
  it("reuses approved copy, short and plain", () => {
    for (const line of [
      "See where paid programs actually lead.",
      "Compare learn-and-earn programs by what they pay and where people who went before you ended up.",
      "Time is currency.",
      "Most of us need money right out the gate, and it's easy to bounce from one stipend program to the next without knowing which ones actually lead somewhere.",
      "See where the road goes before you spend yours.",
      "See what each program pays.",
      "Put two or three side by side.",
      "Get the trade-offs in plain words.",
      "See your money month by month.",
      "No rankings. No pressure. You decide.",
    ]) {
      expect(text, line).toContain(line);
    }
  });
});

describe("landing story: readable without JavaScript", () => {
  it("nothing in the first HTML is hidden, faded or moved (the scroll effects only start in the browser)", () => {
    expect(html).not.toMatch(/opacity:\s*0(?![.\d]*[1-9])/);
    expect(html).not.toMatch(/visibility:\s*hidden/);
    expect(html).not.toMatch(/transform:\s*translate/);
    expect(html).not.toMatch(/\bhidden\b(?=[^>]*data-scene)/);
  });

  it("all the words of every scene are in the HTML", () => {
    for (const n of SCENES) expect(clean(scene(n)).trim().length, n).toBeGreaterThan(40);
  });
});

describe("landing story: compare preview", () => {
  // Read inside each test, so a missing scene fails that test instead of the whole file.
  const preview = () => scene("preview");
  const words = () => clean(preview());

  it("carries the Sample data label", () => {
    expect(words()).toContain("Sample data, not real opportunities.");
  });

  it("shows the demo trio's pay and outcomes, computed by code (no percentages, no ranking)", () => {
    for (const card of landingPreview(SEED_PROGRAMS, SEED_REPORTS, new Date())) {
      expect(words()).toContain(card.name);
      expect(words()).toContain(card.payText);
      if (card.outcome.kind === "shown") {
        expect(words()).toContain(`${card.outcome.jobCount} of ${card.outcome.knownCount} got a job within 90 days of leaving`);
      }
    }
    expect(words()).not.toContain("%");
    expect(words().toLowerCase()).not.toMatch(/\bbest\b|\bwinner\b|\branked?\b|\bscore\b/);
  });

  it("each program card is one link to its program page (no nested controls), and it lifts", () => {
    const cards = [...preview().matchAll(/<a[^>]*href="\/programs\/(prog-[^"]+)"[^>]*>/g)];
    expect(cards.map((m) => m[1])).toEqual(["prog-cashout-crew", "prog-night-aide", "prog-peer-support"]);
    for (const m of cards) expect(m[0]).toMatch(/\blift\b/);
  });
});

describe("landing story: hover lift only on things you can click", () => {
  // Changed Dec 8, 2026 (U41 item 1, Lance approved): the three non-clickable steps became the road's four stops, which are
  // links. Same promise, both ways: the clickable stops lift, and the words that aren't clickable never do.
  it("the road's stops are links and lift; the 'No rankings' line isn't clickable and never lifts", () => {
    const steps = html.slice(html.indexOf("<ol"), html.indexOf("</ol>"));
    const links = [...steps.matchAll(/<a[^>]*>/g)];
    expect(links).toHaveLength(4);
    for (const m of links) expect(m[0]).toMatch(/\blift\b/);
    expect(html).toMatch(/<p(?![^>]*\blift\b)[^>]*>No rankings\. No pressure\. You decide\.<\/p>/);
  });

  it("every element with the lift class is a link or a button", () => {
    for (const m of html.matchAll(/<(\w+)[^>]*class="[^"]*\blift\b[^"]*"/g)) expect(["a", "button"], m[0].slice(0, 60)).toContain(m[1]);
  });

  it("the outline (secondary) action lifts; the amber buttons get the glow on top of their own lift", () => {
    expect(html).toMatch(/<a[^>]*class="[^"]*\blift\b[^"]*"[^>]*>\s*See an example comparison/);
    for (const m of html.matchAll(/<a[^>]*class="([^"]*\bbg-action\b[^"]*)"/g)) expect(m[1]).toMatch(/\bglow\b/);
  });
});

describe("landing story: midnight look", () => {
  it("the hero background is one swappable slot (art today, an image or a looping video later)", () => {
    const hero = scene("hero");
    expect((hero.match(/data-hero-media/g) ?? []).length).toBe(1);
    expect(hero).toMatch(/data-hero-media[^>]*aria-hidden="true"|aria-hidden="true"[^>]*data-hero-media/);
  });

  it("the route line and glows are decoration only: hidden from screen readers, never in the way of a tap", () => {
    for (const m of html.matchAll(/<[^>]*data-(route-line|glow)[^>]*>/g)) {
      expect(m[0]).toContain('aria-hidden="true"');
      expect(m[0]).toMatch(/pointer-events-none/);
    }
    expect((html.match(/data-glow=/g) ?? []).length).toBeGreaterThanOrEqual(2);
  });
});

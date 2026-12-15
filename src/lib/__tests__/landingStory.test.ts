import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import LandingPage from "@/app/page";
import { SEED_PROGRAMS, SEED_REPORTS } from "@/data/seedData";
import { landingPreview } from "@/lib/landingPreview";
import { FLYER_COMPARE_HREF, FLYER_IDS } from "@/lib/story/flyers";
import { ASK_ARI_HREF } from "@/lib/story/roadGeometry";

// U37: the cinematic landing. This is the HTML a visitor gets before any JavaScript runs.
const html = renderToStaticMarkup(createElement(LandingPage));
const clean = (s: string) => s.replace(/<[^>]*>/g, " ").replace(/&#x27;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, "&").replace(/\s+/g, " ");
const text = clean(html);

// Each scene's HTML, from its opening <section data-scene="…"> to the next scene (or the end of <main>).
// Changed Dec 8, 2026 (U41 rework, Lance approved: order and the three-card preview): hero → two flyers → the road →
// Meet Ari → final call to action. "The problem" folded into the flyers' intro; the three-card preview became the flyers.
// Changed Dec 14, 2026 (a-video-embed, Lance approved: "the story video is on, so the landing and sidebar now include it"): the story video spot sits right below the hero now that its ID is set (six scenes).
const SCENES = ["hero", "story", "flyers", "how", "ari", "start"] as const;
function scene(name: (typeof SCENES)[number]): string {
  const start = html.indexOf(`data-scene="${name}"`);
  expect(start, name).toBeGreaterThan(-1);
  const next = SCENES.slice(SCENES.indexOf(name) + 1)
    .map((n) => html.indexOf(`data-scene="${n}"`))
    .find((i) => i > -1);
  return html.slice(start, next ?? html.indexOf("</main>"));
}
const mainButtons = (h: string) => [...h.matchAll(/<a[^>]*class="[^"]*\bbg-action\b[^"]*"[^>]*>([\s\S]*?)<\/a>/g)].map((m) => clean(m[1]).trim());

describe("landing story: six sections", () => {
  it("in order: hero, the story video, two flyers, the road (how it works), Meet Ari, a final call to action", () => {
    const at = SCENES.map((n) => html.indexOf(`data-scene="${n}"`));
    expect(at.every((i) => i > -1)).toBe(true);
    expect([...at].sort((a, b) => a - b)).toEqual(at);
    expect((html.match(/data-scene="/g) ?? []).length).toBe(6);
  });

  // Changed Dec 8, 2026 (U41 rework, Lance approved: full-screen scenes): no blank gaps. Only the hero is near full-screen
  // (about 85%, so the next section peeks in); every other section is as tall as its content. Still labelled sections.
  it("each is a labelled section; only the hero is near full-screen (85%), the others are as tall as their content", () => {
    for (const n of SCENES) {
      const open = /^data-scene="[^"]*"[^>]*>/.exec(scene(n))![0];
      const tag = html.slice(html.lastIndexOf("<section", html.indexOf(`data-scene="${n}"`)), html.indexOf(open) + open.length);
      expect(tag, n).toMatch(/^<section/);
      expect(tag, n).toMatch(/aria-labelledby="[^"]+"/);
      if (n === "hero") expect(tag).toMatch(/min-h-\[calc\(85svh-4rem\)\]/); // with the 4rem bar: about 85% of the screen
      else expect(tag, n).not.toMatch(/min-h-/);
    }
  });

  it("one h1 (the hero), and one h2 per other scene", () => {
    expect((html.match(/<h1[ >]/g) ?? []).length).toBe(1);
    expect(scene("hero")).toMatch(/<h1[ >]/);
    for (const n of ["flyers", "how", "ari", "start"] as const) expect((scene(n).match(/<h2[ >]/g) ?? []).length, n).toBeGreaterThanOrEqual(1);
  });

  // Changed Dec 8, 2026 (U41 rework, Lance approved: buttons): still exactly one main button per section, for the new
  // sections (the flyers end with one Compare button for those two programs; Meet Ari has one button, Ask Ari).
  it("exactly one main (amber) button per scene", () => {
    expect(mainButtons(scene("hero"))).toEqual(["Explore programs"]);
    expect(mainButtons(scene("flyers"))).toEqual(["Compare these two"]);
    expect(mainButtons(scene("how"))).toEqual(["Why we built Reroute"]);
    expect(mainButtons(scene("ari"))).toEqual(["Ask Ari"]);
    expect(mainButtons(scene("start"))).toEqual(["Find a paid program"]);
  });

  it("the main buttons go to the right places", () => {
    const href = (label: string) => new RegExp(`<a[^>]*href="([^"]*)"[^>]*>\\s*${label}`).exec(html)?.[1]?.replace(/&amp;/g, "&");
    expect(href("Explore programs")).toBe("/programs");
    expect(href("Compare these two")).toBe(FLYER_COMPARE_HREF);
    expect(href("Why we built Reroute")).toBe("/about");
    expect(href("Ask Ari")).toBe(ASK_ARI_HREF);
    expect(href("Find a paid program")).toBe("/programs");
  });

  // Changed Dec 8, 2026 (U41 item 1, Lance approved): the three steps' words became the road's four stops' words.
  it("reuses approved copy, short and plain", () => {
    for (const line of [
      "See where paid programs actually lead.",
      // Dec 11, 2026 (Lance approved): the hero subline changed; this line pinned the old one.
      "Paid programs for people coming home. See what each one pays and where people who went before you ended up.",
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

describe("landing hero subline (Lance, Dec 11)", () => {
  it("the line under the headline reads exactly Lance's words; the headline is unchanged; the old subline is gone", () => {
    const hero = /<h1[^>]*id="story-hero"[^>]*>([\s\S]*?)<\/h1>\s*<p[^>]*>([\s\S]*?)<\/p>/.exec(html);
    expect(hero?.[1].trim()).toBe("See where paid programs actually lead.");
    expect(hero?.[2].replace(/\s+/g, " ").trim()).toBe(
      "Paid programs for people coming home. See what each one pays and where people who went before you ended up.",
    );
    expect(text).not.toContain("Compare learn-and-earn programs by what they pay");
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

// Changed Dec 8, 2026 (U41 rework, Lance approved: three-card preview): the preview is now two flyers (CashOut Crew and
// Peer Support Specialist Scholarship). Same promises: Sample data label, numbers computed by code, no percentages or
// ranking, each program is one link to its page that lifts.
describe("landing story: two flyers", () => {
  // Read inside each test, so a missing scene fails that test instead of the whole file.
  const flyers = () => scene("flyers");
  const words = () => clean(flyers());

  it("carries the Sample data label", () => {
    expect(words()).toContain("Sample data, not real opportunities.");
  });

  it("shows the two programs' pay and outcomes, computed by code (no percentages, no ranking)", () => {
    const cards = landingPreview(SEED_PROGRAMS, SEED_REPORTS, new Date()).filter((c) => (FLYER_IDS as readonly string[]).includes(c.id));
    expect(cards).toHaveLength(2);
    for (const card of cards) {
      expect(words()).toContain(card.name);
      expect(words()).toContain(card.payText);
      if (card.outcome.kind === "shown") {
        expect(words()).toContain(`${card.outcome.jobCount} of ${card.outcome.knownCount} got a job within 90 days of leaving`);
      }
    }
    expect(words()).not.toContain("%");
    expect(words().toLowerCase()).not.toMatch(/\bbest\b|\bwinner\b|\branked?\b|\bscore\b/);
  });

  it("each flyer is one link to its program page (no nested controls), and it lifts", () => {
    const cards = [...flyers().matchAll(/<a[^>]*href="\/programs\/(prog-[^"]+)"[^>]*>/g)];
    expect(cards.map((m) => m[1])).toEqual(["prog-cashout-crew", "prog-peer-support"]);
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

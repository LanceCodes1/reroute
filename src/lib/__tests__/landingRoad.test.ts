import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import LandingPage from "@/app/page";
import { PHONE_ROAD, ROAD_STOPS, WIDE_ROAD } from "@/lib/story/roadGeometry";

// U41 item 1, THE ROAD, as it is in the first HTML (before any JavaScript).
const html = renderToStaticMarkup(createElement(LandingPage));
const clean = (s: string) => s.replace(/<[^>]*>/g, " ").replace(/&#x27;/g, "'").replace(/&amp;/g, "&").replace(/\s+/g, " ");
const how = () => {
  const start = html.indexOf('data-scene="how"');
  expect(start).toBeGreaterThan(-1);
  return html.slice(start, html.indexOf('data-scene="ari"'));
};
const road = () => {
  const h = how();
  const start = h.indexOf("data-road=");
  expect(start).toBeGreaterThan(-1);
  return h.slice(start, h.indexOf("data-road-end"));
};

describe("the road replaces the three steps", () => {
  it("the old steps and the decorative route line are gone", () => {
    for (const old of ["Know what it pays.", "See where it leads.", "Make your own choice."]) expect(clean(html)).not.toContain(old);
    expect(html).not.toContain("data-route-line");
  });

  // Round 3 (Lance approved, Dec 9): the folded panel is gone; the always-visible "What Reroute isn't" strip replaces it.
  it("keeps the 'No rankings' line, the visible isn't strip (no fold) and the scene's one main button", () => {
    const h = how();
    expect(clean(h)).toContain("No rankings. No pressure. You decide.");
    expect(h).not.toMatch(/<details/);
    expect(h).toMatch(/<ul[^>]*aria-label="What Reroute isn&#x27;t"/);
    expect([...h.matchAll(/<a[^>]*class="[^"]*\bbg-action\b[^"]*"[^>]*>([^<]*)<\/a>/g)].map((m) => m[1].trim())).toEqual(["Why we built Reroute"]);
  });
});

describe("four stops, each a working link from the start", () => {
  it("in reading order, with their words, as links that lift", () => {
    const links = [...road().matchAll(/<a[^>]*href="([^"]*)"[^>]*>([\s\S]*?)<\/a>/g)];
    expect(links.map((m) => m[1].replace(/&amp;/g, "&"))).toEqual(ROAD_STOPS.map((s) => s.href));
    links.forEach((m, i) => {
      expect(clean(m[2])).toContain(ROAD_STOPS[i].label);
      expect(clean(m[2])).toContain(ROAD_STOPS[i].text);
      expect(m[0]).toMatch(/\blift\b/);
    });
  });

  it("lit and unlit differ by shape, not color alone: a hollow ring, filled in when lit", () => {
    for (const m of road().matchAll(/<a[^>]*data-lit="([^"]*)"/g)) expect(m[1]).toBe("true"); // first HTML: the whole road, all lit
    expect((road().match(/data-stop-fill/g) ?? []).length).toBe(4);
    expect((road().match(/data-stop-ring/g) ?? []).length).toBe(4);
  });
});

describe("the line: fixed viewBoxes, fully drawn in the first HTML", () => {
  it("a winding line on wide screens and a straight one down the left on phones, each with its fixed viewBox", () => {
    const r = road();
    expect(r).toContain(`viewBox="${WIDE_ROAD.viewBox}"`);
    expect(r).toContain(`viewBox="${PHONE_ROAD.viewBox}"`);
    expect(r).toContain(`d="${WIDE_ROAD.d}"`);
    expect(r).toContain(`d="${PHONE_ROAD.d}"`);
  });

  it("one thick amber line, nothing hiding part of it before JavaScript", () => {
    for (const m of road().matchAll(/<path[^>]*data-road-line[^>]*>/g)) {
      expect(m[0]).toMatch(/stroke="#FFBF47"/i);
      expect(Number(/stroke-width="(\d+)"/.exec(m[0])![1])).toBeGreaterThanOrEqual(8);
      expect(m[0]).not.toMatch(/stroke-dash|pathLength|stroke-dashoffset/);
    }
    expect((road().match(/data-road-line/g) ?? []).length).toBe(2);
  });

  it("the lines are decoration: hidden from screen readers and taps (the links carry the meaning)", () => {
    for (const m of road().matchAll(/<svg[^>]*>/g)) {
      expect(m[0]).toContain('aria-hidden="true"');
      expect(m[0]).toMatch(/pointer-events-none/);
    }
  });
});

describe("no scroll hijacking", () => {
  it("the landing's own code adds no wheel or touch listeners", () => {
    for (const f of ["src/app/page.tsx", "src/components/story/Road.tsx", "src/components/story/StoryScene.tsx", "src/components/story/HeroBackdrop.tsx"]) {
      expect(readFileSync(f, "utf8"), f).not.toMatch(/wheel|touchstart|touchmove|onTouch|onWheel/i);
    }
  });
});

describe("no scroll snap, no public Admin link", () => {
  it("the landing page has no scroll snap", () => {
    expect(readFileSync("src/app/globals.css", "utf8")).not.toMatch(/scroll-snap/);
  });

  it("the footer has no Admin · Navigator sign-in link", () => {
    const footer = html.slice(html.indexOf("<footer"));
    expect(footer).not.toContain("/navigator");
    expect(clean(footer)).not.toContain("Navigator sign-in");
    expect(footer).toContain('href="/about"');
    expect(footer).toContain('href="/whats-next"');
  });
});

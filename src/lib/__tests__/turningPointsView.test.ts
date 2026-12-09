import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { RoutesView } from "@/components/RoutesView";
import { SEED_PROGRAMS } from "@/data/seedData";
import { SAMPLE_ROUTES } from "@/lib/routes/sampleRoutes";
import { turningPoints } from "@/lib/routes/turningPoints";

// U47: on each road, three turning-point cards replace the "Key moments" list. Native <details>, so they open on tap or
// by keyboard with no JavaScript needed; the first starts open. The chart's numbered pins are the same three months.
const NAMES = Object.fromEntries(SEED_PROGRAMS.map((p) => [p.id, p.name]));
const clean = (s: string) => s.replace(/<[^>]*>/g, " ").replace(/&#x27;/g, "'").replace(/&amp;/g, "&").replace(/\s+/g, " ").trim();
// Each road shown on its own (the view shows the first road in the list).
const viewOf = (id: string) =>
  renderToStaticMarkup(createElement(RoutesView, { routes: [SAMPLE_ROUTES.find((r) => r.id === id)!, ...SAMPLE_ROUTES.filter((r) => r.id !== id)], programNames: NAMES }));
const dollars = (c: number) => `$${(c / 100).toLocaleString("en-US", { maximumFractionDigits: 0 })}`;

for (const route of SAMPLE_ROUTES) {
  describe(`${route.personName}'s road`, () => {
    const html = viewOf(route.id);
    const points = turningPoints(route);
    const cards = [...html.matchAll(/<details[^>]*data-turning-point="(\d+)"[^>]*>([\s\S]*?)<\/details>/g)];

    it("has a 'Turning points' region with three cards, and no Key moments list", () => {
      expect(html).toMatch(/<section[^>]*aria-labelledby="turning-points-[^"]+"/);
      expect(clean(html)).toContain("Turning points");
      expect(html).not.toContain("Key moments");
      expect(cards.map((c) => Number(c[1]))).toEqual(points.map((p) => p.month));
    });

    it("the first card starts open; the others start closed", () => {
      const opens = cards.map((c) => /<details[^>]*\sopen(=""|\s|>)/.test(c[0]));
      expect(opens).toEqual([true, false, false]);
    });

    it("closed: the label, the month and a short line; open: that month's amount and its note, word for word", () => {
      cards.forEach((c, i) => {
        const p = points[i];
        const summary = clean(/<summary[\s\S]*?<\/summary>/.exec(c[2])![0]);
        expect(summary).toContain(p.label);
        expect(summary).toContain(`Month ${p.month}`);
        expect(summary).toContain(p.short);
        const body = clean(c[2].slice(c[2].indexOf("</summary>")));
        expect(body).toContain(dollars(p.incomeCents));
        expect(body).toContain(p.note);
      });
    });

    it("each card's tap area is 48 px tall at least, and its number matches its pin (not color alone)", () => {
      cards.forEach((c, i) => {
        expect(c[2]).toMatch(/<summary[^>]*\bmin-h-12\b/);
        expect(clean(/<summary[\s\S]*?<\/summary>/.exec(c[2])![0])).toMatch(new RegExp(`^${i + 1}\\b`));
      });
    });

    it("the chart's pins are exactly the three turning-point months, numbered 1 to 3 in order", () => {
      const pins = [...html.matchAll(/data-pin-month="(\d+)"[^>]*>(\d)</g)].map((m) => [Number(m[1]), Number(m[2])]);
      expect(pins).toEqual(points.map((p, i) => [p.month, i + 1]));
    });

    it("keeps the totals, the month-by-month list and the fictional label", () => {
      const text = clean(html);
      expect(text).toContain("Earned in Year 1");
      expect(text).toContain("See it month by month");
      expect(text).toContain(`${route.personName} (fictional).`);
    });
  });
}

describe("Tomas's road says plainly how the year ends", () => {
  it("under the cards: he ends the year with no steady job yet", () => {
    const html = viewOf("stipend-chaser");
    const region = html.slice(html.indexOf("turning-points-"), html.indexOf("Earned in Year 1"));
    expect(clean(region)).toContain("He ends the year with no steady job yet.");
    expect(clean(viewOf("slow-and-steady"))).not.toContain("He ends the year with no steady job yet.");
  });
});

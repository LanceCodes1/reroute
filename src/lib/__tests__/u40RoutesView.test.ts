import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import RoutesPage from "@/app/routes/page";
import { RoutesView } from "@/components/RoutesView";
import { SEED_PROGRAMS } from "@/data/seedData";
import { routeSummary } from "@/lib/routes/routeSummary";
import { SAMPLE_ROUTES } from "@/lib/routes/sampleRoutes";

// U40 Routes polish: the first screen says what this is in one line; the road and its key moments are the star;
// program names link to their pages, only when the program exists. No math or data changes.
const NAMES = Object.fromEntries(SEED_PROGRAMS.filter((p) => p.status === "active").map((p) => [p.id, p.name]));
const clean = (s: string) => s.replace(/<[^>]*>/g, " ").replace(/&#x27;/g, "'").replace(/&amp;/g, "&").replace(/\s+/g, " ");
const view = (routes = SAMPLE_ROUTES, names: Record<string, string> = NAMES) => renderToStaticMarkup(createElement(RoutesView, { routes, programNames: names }));

describe("Routes page intro", () => {
  const html = renderToStaticMarkup(createElement(RoutesPage));
  const text = clean(html);

  // Changed Dec 8, 2026 (U43, Lance approved label-location changes): "Sample data, not real opportunities." moved into the
  // app header (appFrame.test.ts). "Fictional" is still said on the page, in the footer line below.
  it("is labeled Sample data by the app header, and keeps the footer line", () => {
    expect(text).not.toContain("Sample data, not real opportunities.");
    expect(text).toContain("Fictional routes built from sample data. Not a promise.");
  });

  it("says what this is and why to care in one short line under the h1", () => {
    const intro = /<h1[^>]*>Routes<\/h1>\s*<p[^>]*>([^<]*)<\/p>/.exec(html);
    expect(intro).not.toBeNull();
    expect(intro![1]).toBe("Three fictional first years home, month by month. See where each road led before you pick yours.");
    expect(intro![1].length).toBeLessThanOrEqual(100);
  });
});

describe("Routes: key moments are the star", () => {
  const html = view();

  // Changed Dec 8, 2026 (U47, Lance approved: tests about the old Key moments list): the list became the "Turning points"
  // cards. Same check: they sit with the chart, after it, side by side on wide screens.
  it("the chart and its key moments sit together, side by side on wide screens", () => {
    const pair = /<div[^>]*data-road-star[^>]*>/.exec(html);
    expect(pair).not.toBeNull();
    expect(pair![0]).toMatch(/lg:grid-cols-/);
    const star = html.slice(html.indexOf("data-road-star"));
    expect(star.indexOf("<figure")).toBeGreaterThan(-1);
    expect(star.indexOf("data-turning-points")).toBeGreaterThan(star.indexOf("<figure"));
  });

  it("the chart and key moments come before the totals; every total is still there, from routeSummary", () => {
    const s = routeSummary(SAMPLE_ROUTES[0]);
    expect(html.indexOf("data-road-star")).toBeGreaterThan(-1);
    expect(html.indexOf("data-road-star")).toBeLessThan(html.indexOf("Earned in Year 1"));
    const text = clean(html);
    expect(text).toContain(`$${(s.totalCents / 100).toLocaleString("en-US")}`);
    expect(text).toContain("Months with no income");
    expect(text).toContain("How it ended");
  });
});

describe("Routes: program names link to their pages, never invented", () => {
  // Changed Dec 8, 2026 (U47, Lance approved: tests about the old Key moments list): Month 4 is now the "Pivoted" turning
  // point card. Same check: that program month links the program.
  it("a key moment in a program month links that program", () => {
    // Short-term income, Month 4 (Pivoted): Studio Crew Pathway.
    const moments = view().slice(view().indexOf("data-turning-points"));
    expect(moments).toMatch(/<a[^>]*href="\/programs\/prog-studio-crew"[^>]*>[^<]*Studio Crew Pathway/);
  });

  it("the month-by-month list links each program name", () => {
    const list = view().slice(view().indexOf("See it month by month"));
    expect(list).toMatch(/href="\/programs\/prog-cashout-crew"/);
    expect(list).toMatch(/href="\/programs\/prog-studio-crew"/);
  });

  it("a program the app doesn't have shows as plain text, with no link", () => {
    const noStudio = Object.fromEntries(Object.entries(NAMES).filter(([id]) => id !== "prog-studio-crew"));
    const html = view(SAMPLE_ROUTES, noStudio);
    expect(html).not.toContain('href="/programs/prog-studio-crew"');
    expect(html).toContain("prog-studio-crew");
  });

  it("every program link points at a real active program", () => {
    for (const m of view().matchAll(/href="\/programs\/([^"]+)"/g)) expect(NAMES[m[1]], m[1]).toBeDefined();
  });
});

describe("Routes: lift only on clickable things", () => {
  const html = view();

  it("the strip cards and the other tabs lift (the selected tab is already amber, so it stays put); the totals and the chart don't", () => {
    for (const m of html.matchAll(/<button[^>]*>/g)) {
      if (/aria-selected="true"/.test(m[0])) expect(m[0]).not.toMatch(/\blift\b/);
      else expect(m[0], m[0].slice(0, 80)).toMatch(/\blift\b/);
    }
    for (const m of html.matchAll(/<(\w+)[^>]*class="[^"]*\blift\b[^"]*"/g)) expect(["a", "button"]).toContain(m[1]);
  });

  it("no ranking, no winner, no percentages", () => {
    const text = clean(html);
    expect(text).not.toMatch(/\bbest\b(?! money yet)|\brank|\bwinner/i);
    expect(text).not.toContain("%");
  });
});

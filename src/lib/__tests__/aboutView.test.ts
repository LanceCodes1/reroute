import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { AboutView, ABOUT_SECTIONS } from "@/components/AboutView";
import { EXAMPLE_COMPARE_HREF } from "@/lib/siteLinks";

const html = renderToStaticMarkup(createElement(AboutView));
const count = (re: RegExp) => (html.match(re) ?? []).length;

describe("AboutView", () => {
  it("carries the site-wide Sample data label", () => {
    expect(html).toContain("Sample data, not real opportunities.");
  });

  it("has exactly one h1 and one h2 per section after the intro", () => {
    expect(count(/<h1[ >]/g)).toBe(1);
    expect(count(/<h2[ >]/g)).toBe(ABOUT_SECTIONS.length);
  });

  it("renders the sections in order", () => {
    expect(ABOUT_SECTIONS).toEqual(["why", "who", "how", "isnt", "numbers", "ari", "made", "next"]);
    const at = ABOUT_SECTIONS.map((key) => html.indexOf(`data-section="${key}"`));
    expect(at.every((i) => i >= 0)).toBe(true);
    expect([...at].sort((a, b) => a - b)).toEqual(at);
  });

  it("keeps every line of copy a [LANCE: …] placeholder", () => {
    expect(count(/\[LANCE: [^\]]+\]/g)).toBeGreaterThanOrEqual(ABOUT_SECTIONS.length + 2);
    // Strip tags, placeholders and the three fixed UI texts; nothing else may remain.
    const left = html
      .replace(/<[^>]*>/g, " ")
      .replace(/\[LANCE: [^\]]+\]/g, " ")
      .replace("Sample data, not real opportunities.", " ")
      .replace("Browse programs", " ")
      .replace("See an example comparison", " ")
      .replace(/&#x27;|&amp;/g, " ")
      .trim();
    expect(left).toBe("");
  });

  it("lists how it works as an ordered list of three steps", () => {
    const how = html.slice(html.indexOf('data-section="how"'), html.indexOf('data-section="isnt"'));
    expect(how).toContain("<ol");
    expect((how.match(/<li[ >]/g) ?? []).length).toBe(3);
  });

  it("ends with links to Browse and the example comparison", () => {
    const next = html.slice(html.indexOf('data-section="next"'));
    expect(next).toContain('href="/programs"');
    expect(next).toContain(`href="${EXAMPLE_COMPARE_HREF}"`);
  });

  it("names no program, organization or outcome", () => {
    expect(html).not.toMatch(/CashOut|Ridgeline|Next Level|of \d+ reported|%/);
  });
});

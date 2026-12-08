import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import LandingPage from "@/app/page";
import { ProgramsHeader } from "@/components/ProgramsHeader";

// U3: a first-time tip on /programs, and a bigger "Sample data" label on the landing page (Lance's words, Dec 7).
describe("/programs first-time tip", () => {
  const html = renderToStaticMarkup(createElement(ProgramsHeader));

  it("keeps the one h1, then the tip right under it, word for word", () => {
    expect(html).toMatch(/^<h1[^>]*>Programs<\/h1><p[^>]*>Check Compare on 2 or 3 programs to see where each one led\.<\/p>$/);
  });

  it("the tip is body text (16 px), not a quiet caption", () => {
    const tip = html.slice(html.indexOf("<p"));
    expect(tip).toContain("text-base");
    expect(tip).not.toMatch(/text-(xs|sm)\b/);
  });
});

describe("landing Sample data label", () => {
  const html = renderToStaticMarkup(createElement(LandingPage));
  const label = /<p class="([^"]*)">\s*Sample data, not real opportunities\.\s*<\/p>/.exec(html);

  it("is 14 px (text-sm), same words", () => {
    expect(label).not.toBeNull();
    expect(label![1].split(" ")).toContain("text-sm");
    expect(label![1]).not.toMatch(/\btext-xs\b/);
  });

  it("keeps its colors and pill shape", () => {
    for (const c of ["text-muted-foreground", "border", "rounded-full"]) expect(label![1].split(" ")).toContain(c);
  });
});

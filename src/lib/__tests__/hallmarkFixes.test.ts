import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { contrastRatio } from "@/lib/contrast";
import { PAGE_HEADING } from "@/lib/pageHeading";
import { SELECTED_RING, SELECTED_RING_WHEN_CHECKED } from "@/lib/selectedLook";

// Hallmark fixes (Lance, Dec 11; audit docs/design/hallmark-audit.md). The design system is the boss.
const src = (f: string) => readFileSync(f, "utf8");
const css = src("src/app/globals.css");
function tokens(selector: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (let at = css.indexOf(`\n${selector} {`); at >= 0; at = css.indexOf(`\n${selector} {`, at + 1)) {
    const blk = css.slice(at, css.indexOf("\n}", at));
    for (const m of blk.matchAll(/--([a-z0-9-]+):\s*(#[0-9a-fA-F]{6})\s*;/g)) out[m[1]] = m[2].toUpperCase();
  }
  return out;
}
const ratio = (a: string, b: string) => contrastRatio(a, b);

describe("2. one shared page heading: 28 px phone, 36 px desktop (DESIGN-SYSTEM §2: Manrope 700)", () => {
  it("the shared style has the spec sizes and weight", () => {
    expect(PAGE_HEADING).toMatch(/(^| )text-\[28px\]( |$)/);
    expect(PAGE_HEADING).toMatch(/(^| )md:text-\[36px\]( |$)/);
    expect(PAGE_HEADING).toMatch(/(^| )font-bold( |$)/);
    expect(PAGE_HEADING).toMatch(/(^| )font-heading( |$)/);
  });

  // Creator's h1 is Lane A's (PR #91, creator title): it already measures 28 / 36 and is left as is.
  const pages = [
    "src/components/ProgramsHeader.tsx",
    "src/components/ProgramDetail.tsx",
    "src/app/compare/page.tsx",
    "src/app/ari/page.tsx",
    "src/app/stack/page.tsx",
    "src/app/routes/page.tsx",
    "src/app/flyer-drop/page.tsx",
    "src/components/AboutView.tsx",
    "src/components/WhatsNextView.tsx",
    "src/app/navigator/page.tsx",
    // Review (Dec 11): the two admin form pages were missed at first.
    "src/app/navigator/programs/new/page.tsx",
    "src/app/navigator/programs/[id]/edit/page.tsx",
  ];
  it.each(pages)("%s: its h1 uses PAGE_HEADING", (f) => {
    const h1 = src(f).match(/<h1[^>]*>/)?.[0] ?? "";
    expect(h1, f).toContain("PAGE_HEADING");
    expect(h1, f).not.toMatch(/text-3xl|text-2xl|text-\[28px\]|md:text-4xl/);
  });
});

it("the What's next preview pages use the same heading (no separate copy)", () => {
  expect(src("src/components/PreviewParts.tsx")).toMatch(/PREVIEW_H1 = PAGE_HEADING/);
});

describe("1. one selection style: outline + check, never an amber fill", () => {
  // Lance approved: selected look is teal (Dec 14, select-style). Was "ring-2 ring-focus" (the near-black ring, amber in dark).
  it("the shared selected look is the program card's: a 2 px teal-green ring plus a light teal fill", () => {
    expect(SELECTED_RING).toBe("border-selected! ring-2 ring-selected selected-fill");
    expect(SELECTED_RING_WHEN_CHECKED).toBe(
      "has-[:checked]:border-selected! has-[:checked]:ring-2 has-[:checked]:ring-selected has-[:checked]:selected-fill",
    );
    expect(src("src/components/ui/card.tsx")).toContain("SELECTED_RING");
  });

  it("Ask Ari's chips: ring + check when checked, no amber fill", () => {
    const panel = src("src/components/AskAriPanel.tsx");
    expect(panel).toContain("SELECTED_RING_WHEN_CHECKED");
    expect(panel).not.toMatch(/has-\[:checked\]:bg-action|has-\[:checked\]:text-action-foreground/);
    expect(panel).toMatch(/<Check[^>]*group-has-\[:checked\]:block/);
  });

  it("Compare's 'Ask another AI' chips: the same ring + check (no border-2 / muted fill, no visible native radio)", () => {
    const ask = src("src/components/AskOutside.tsx");
    expect(ask).toContain("SELECTED_RING_WHEN_CHECKED");
    expect(ask).not.toMatch(/has-\[:checked\]:border-2|has-\[:checked\]:bg-muted/);
    expect(ask).toMatch(/aria-hidden="true" className="hidden font-bold group-has-\[:checked\]:inline">\s*✓/); // text check: the box has no icons
  });

  it("Routes: the selected tab and the selected card in 'All three side by side' use the ring and a check, no amber fill", () => {
    const routes = src("src/components/RoutesView.tsx");
    expect(routes).not.toMatch(/isSelected \? "bg-action/);
    expect(routes.match(/SELECTED_RING\b/g)?.length ?? 0).toBeGreaterThanOrEqual(2);
    expect(routes.match(/<Check aria-hidden="true"/g)?.length ?? 0).toBeGreaterThanOrEqual(2); // the tab and the "Showing" card
  });

  it("Routes tabs reserve the check's space (invisible when not selected), so a tab never changes width", () => {
    const routes = src("src/components/RoutesView.tsx");
    expect(routes).not.toMatch(/isSelected && <Check/);
    expect(routes).toMatch(/<Check aria-hidden="true" className=\{`size-4 \$\{isSelected \? "" : "invisible"\}`\}/);
  });
});

describe("4. Ari's card uses the violet Ari look, AA in light and dark", () => {
  const light = tokens(":root");
  const dark = tokens(".dark");
  it("tokens exist and are violet, not cyan", () => {
    expect(light["ari-violet"]).toBe("#6D4AE0");
    expect(dark["ari-violet"]).toBe("#A99BFF");
  });
  it("as text: AA (4.5:1) on the card and the page in both modes; the landing card (#18233A) too", () => {
    expect(ratio(light["ari-violet"], "#FFFFFF")).toBeGreaterThanOrEqual(4.5);
    expect(ratio(light["ari-violet"], "#F6F5F0")).toBeGreaterThanOrEqual(4.5);
    expect(ratio(dark["ari-violet"], "#202D38")).toBeGreaterThanOrEqual(4.5);
    expect(ratio(dark["ari-violet"], "#101820")).toBeGreaterThanOrEqual(4.5);
    expect(ratio(dark["ari-violet"], "#18233A")).toBeGreaterThanOrEqual(4.5);
  });
  it("the /ari card's edge, glow and label use the violet token; no teal-violet mix", () => {
    const panel = src("src/components/AskAriPanel.tsx");
    expect(panel).not.toContain("var(--teal-text)_55%");
    expect(panel).toContain("border-ari-violet");
    expect(panel).toMatch(/text-ari-violet[^"]*">\s*Ari is an AI explainer/);
  });
  it("the landing's Meet Ari card uses the same violet (no teal mix in .ari-card, label not teal)", () => {
    const block = css.slice(css.indexOf(".ari-card {"), css.indexOf("}", css.indexOf(".ari-card {")));
    expect(block).not.toMatch(/1fb5a7|31 181 167/i);
    expect(block).toMatch(/#a99bff|169 155 255/i);
    expect(src("src/app/page.tsx")).toMatch(/text-ari-violet[^"]*">\s*<Sparkles[^>]*>\s*AI guide/);
  });
});

describe("5. landing pay chip: outlined, not an amber fill, still prominent", () => {
  it("no bg-action on the pay tag; an outline; bold and larger than the program name (pay is the strongest figure)", () => {
    const flyers = src("src/components/story/Flyers.tsx");
    const tag = flyers.match(/<span data-flyer-part="pay"[^>]*>/)?.[0] ?? "";
    expect(tag).not.toMatch(/bg-action|text-action-foreground/);
    expect(tag).toMatch(/border-2/);
    expect(tag).toMatch(/font-(bold|extrabold)/);
    // Follow-up (Lance, Dec 11): larger than the name's text-2xl (24 px), so 28 px or more.
    expect(flyers).toMatch(/<h3 className="[^"]*text-2xl/);
    expect(tag).toMatch(/text-\[(2[89]|3\d)px\]|text-3xl|text-4xl/);
  });
});

describe("6. program page: sentence-case labels, 'Add to compare' is the one amber button", () => {
  it("no all-caps labels on the program page", () => {
    expect(src("src/components/ProgramDetail.tsx")).not.toMatch(/\buppercase\b/);
    expect(src("src/components/ShareReport.tsx")).not.toMatch(/\buppercase\b/);
  });
  it("Add to compare is amber only while it means 'add' (picked or full: outline); Send report is not amber and 44 px", () => {
    const add = src("src/components/AddToCompare.tsx");
    expect(add).toMatch(/variant=\{picked \|\| full \? "outline" : "default"\}/);
    const share = src("src/components/ShareReport.tsx");
    expect(share).toMatch(/<Button type="submit" variant="outline" size="action"/);
    expect(share).not.toMatch(/size="lg"/);
  });
});

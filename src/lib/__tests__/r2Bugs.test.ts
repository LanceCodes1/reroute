import { readFileSync } from "node:fs";
import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { SEED_PROGRAMS, SEED_REPORTS } from "@/data/seedData";
import { CompareSelection } from "@/components/CompareSelection";
import { ProgramCard } from "@/components/ProgramCard";
import { toProgramCard } from "@/lib/toProgramCard";

// Round 2 bugs (Lance, Dec 8). Browse: only the Compare button goes anywhere new; a card, its text and a full card's
// Compare box never navigate. Sidebar: the navy column reaches the screen's bottom at every scroll position.
const NOW = new Date("2026-12-18T00:00:00Z");
const cardHtml = (id: string) =>
  renderToStaticMarkup(
    createElement(
      CompareSelection,
      { activeIds: [id] } as { activeIds: string[]; children: ReactNode },
      createElement(ProgramCard, { card: toProgramCard(SEED_PROGRAMS.find((p) => p.id === id)!, SEED_REPORTS.filter((r) => r.programId === id), NOW) }),
    ),
  );
const src = (path: string) => readFileSync(path, "utf8");

describe("Browse: clicks never navigate except the program name and the Compare button", () => {
  it("the card has no stretched link: the name is the only link, and nothing covers the card", () => {
    const html = cardHtml("prog-gold-coast-solar");
    expect(html).not.toContain("after:absolute");
    expect(html).not.toContain("after:inset-0");
    expect((html.match(/<a\s/g) ?? []).length).toBe(1);
    expect(html).toMatch(/<a[^>]*href="\/programs\/prog-gold-coast-solar"[^>]*>Gold Coast Solar Fellowship<\/a>/);
  });

  it("a full card's Compare box stays where it is: no pointer-events-none, so a click can't fall through", () => {
    const toggle = src("src/components/CompareToggle.tsx");
    expect(toggle).not.toContain("pointer-events-none");
    expect(toggle).toMatch(/cursor-not-allowed/);
  });

  it("with 2 or 3 picked, Compare is the big 52 px button right beside Clear, with a soft glow only without Reduce Motion", () => {
    const bar = src("src/components/CompareBar.tsx");
    expect(bar).toMatch(/size: "action"/);
    expect(bar).toMatch(/motion-safe:shadow-\[[^\]]*255_191_71/);
    // Clear comes right before Compare in the same group.
    expect(bar.indexOf(">\n            Clear")).toBeLessThan(bar.indexOf("Compare →"));
  });
});

describe("Browse cards: a soft colored shadow and a subtle lift", () => {
  const card = src("src/components/SelectableCard.tsx");

  it("rest: a soft teal-tinted shadow in light mode and a soft amber one in dark mode", () => {
    expect(card).toMatch(/\[--shadow-card:[^\]]*0_121_111/);
    expect(card).toMatch(/dark:\[--shadow-card:[^\]]*255_191_71/);
  });

  it("hover and keyboard focus: a softer glow than the landing's lift (lighter amber)", () => {
    const glow = /\[--shadow-lift:([^\]]*)\]/.exec(card)?.[1] ?? "";
    const alphas = [...glow.matchAll(/\/0?(\.\d+)\)/g)].map((m) => Number(m[1]));
    expect(alphas.length).toBeGreaterThan(0);
    // The landing's light glow uses 0.55 amber; the program cards stay at or under 0.35.
    for (const a of alphas) expect(a).toBeLessThanOrEqual(0.35);
  });
});

describe("Sidebar: the navy column fills to the bottom of the screen", () => {
  const shell = src("src/components/AppShell.tsx");

  it("a full-height navy column holds the sticky sidebar, so no page color shows under it when the header scrolls away", () => {
    expect(shell).toMatch(/data-sidebar-column[^>]*className="dark hidden shrink-0 border-r bg-background md:block"/);
    expect(shell.indexOf("data-sidebar-column")).toBeLessThan(shell.indexOf('aria-label="Sidebar"'));
  });
});

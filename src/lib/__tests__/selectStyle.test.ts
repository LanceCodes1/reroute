import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { contrastRatio, luminance } from "@/lib/contrast";
import { HOVER_LIFT, SELECTED_RING, SELECTED_RING_WHEN_CHECKED } from "@/lib/selectedLook";

// Select-style restyle (Lance, Dec 14): one hover lift for every clickable card and chip (the Sample routes tabs' lift),
// one teal-green selected look (2 px ring + light teal fill + the check), and a teal focus ring. AA in light and dark.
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
const MIDNIGHT = "#101820"; // the top bar and sidebar, both modes
const modes = { light: { t: tokens(":root") }, dark: { t: tokens(".dark") } };

describe("1. hover: every clickable card and chip lifts like the Sample routes tabs", () => {
  it("the shared hover is the routes tabs' lift (rise + soft shadow) plus a faint tint, and keeps a selected ring", () => {
    expect(HOVER_LIFT).toBe("lift keep-ring hover:bg-muted");
  });

  it.each([
    ["Compare 'Ask another AI' chips", "src/components/AskOutside.tsx"],
    ["Ask Ari answer chips", "src/components/AskAriPanel.tsx"],
    ["Send a flyer sample tray cards", "src/components/SampleFlyerTray.tsx"],
    ["Sample routes tabs and cards (the reference)", "src/components/RoutesView.tsx"],
  ])("%s use HOVER_LIFT", (_, f) => {
    expect(src(f)).toMatch(/\$\{HOVER_LIFT\}/);
  });

  it("the sample tray drops its old teal-only hover (no transition-colors / hover:bg-alt)", () => {
    expect(src("src/components/SampleFlyerTray.tsx")).not.toMatch(/hover:bg-alt\/10|transition-colors/);
  });

  it("Browse program cards keep their lift-within rise and soft glow, and gain the faint tint", () => {
    const card = src("src/components/SelectableCard.tsx");
    expect(card).toMatch(/lift-within/);
    expect(card).toMatch(/hover:bg-muted/);
  });

  it("Reduce Motion: .lift never moves, only the shadow shows", () => {
    expect(css).toMatch(/@media \(hover: hover\) and \(prefers-reduced-motion: reduce\) \{\s*\.lift:hover \{\s*box-shadow: var\(--shadow-lift\);\s*\}/);
    expect(css).toMatch(/@media \(hover: hover\) and \(prefers-reduced-motion: no-preference\) \{\s*\.lift:hover \{\s*transform: translateY\(-2px\);/);
  });
});

describe("2. selected: a teal-green 2 px ring plus a light teal fill, one shared style", () => {
  it("the shared look: ring-2 in --selected plus the selected fill; no near-black focus ring", () => {
    // Review (Dec 14): the border turns teal too (important, so it beats each place's own border color): one solid outline.
    expect(SELECTED_RING).toBe("border-selected! ring-2 ring-selected selected-fill");
    expect(SELECTED_RING_WHEN_CHECKED).toBe(
      "has-[:checked]:border-selected! has-[:checked]:ring-2 has-[:checked]:ring-selected has-[:checked]:selected-fill",
    );
    expect(SELECTED_RING + SELECTED_RING_WHEN_CHECKED).not.toMatch(/ring-focus|ring-foreground/);
  });

  it("the tokens are Route Teal (light) and the bright teal-green (dark), the site's 'other option' color", () => {
    expect(modes.light.t["selected"]).toBe("#00796F");
    expect(modes.dark.t["selected"]).toBe("#2EC4A0");
    expect(css).toMatch(/@theme inline \{[^}]*--color-selected: var\(--selected\);/);
    expect(css).toMatch(/@utility selected-fill \{\s*background-image: linear-gradient\(var\(--selected-fill\), var\(--selected-fill\)\);\s*\}/);
    expect(modes.light.t["selected-fill"]).toMatch(/^#[0-9A-F]{6}$/);
    expect(modes.dark.t["selected-fill"]).toMatch(/^#[0-9A-F]{6}$/);
  });

  // A solid fill per theme (not see-through): a translucent teal brightens the dark card and drops muted text under AA.
  for (const [mode, { t }] of Object.entries(modes)) {
    describe(mode, () => {
      const fill = t["selected-fill"];
      it("the ring is 3:1 against the page, the card and its own fill", () => {
        for (const bg of [t.background, t.card, fill]) {
          expect(contrastRatio(t.selected, bg), `${t.selected} on ${bg}`).toBeGreaterThanOrEqual(3);
        }
      });
      it("text on the fill stays AA (4.5:1), muted text included", () => {
        for (const fg of [t.foreground, t["muted-foreground"], t["card-foreground"], t["teal-text"], t.primary]) {
          expect(contrastRatio(fg, fill), `${fg} on ${fill}`).toBeGreaterThanOrEqual(4.5);
        }
      });
      it("the fill is a light tint: teal-leaning and close to the card, not a solid block", () => {
        const [r, g, b] = [1, 3, 5].map((i) => parseInt(fill.slice(i, i + 2), 16));
        expect(g).toBeGreaterThan(r); // teal-green hue
        expect(b).toBeGreaterThan(r);
        expect(Math.abs(luminance(fill) - luminance(t.card))).toBeLessThan(0.15);
      });
    });
  }

  it.each([
    ["the shared Card (Browse picks)", "src/components/ui/card.tsx", "SELECTED_RING"],
    ["Routes tabs and the 'Showing' card", "src/components/RoutesView.tsx", "SELECTED_RING"],
    ["Ask another AI chips", "src/components/AskOutside.tsx", "SELECTED_RING_WHEN_CHECKED"],
    ["Ask Ari answer chips", "src/components/AskAriPanel.tsx", "SELECTED_RING_WHEN_CHECKED"],
  ])("%s use the shared look, with no near-black selected border", (_, f, name) => {
    const s = src(f);
    expect(s).toContain(name);
    expect(s).not.toMatch(/has-\[:checked\]:border-(foreground|selected)|has-\[:checked\]:ring-focus/); // only the shared look
  });

  it("the check stays (Card badge, Ari chips' icon, Ask another AI's text check, Routes' icon)", () => {
    expect(src("src/components/ui/card.tsx")).toMatch(/<Check /);
    expect(src("src/components/AskAriPanel.tsx")).toMatch(/<Check[^>]*group-has-\[:checked\]:block/);
    expect(src("src/components/AskOutside.tsx")).toMatch(/group-has-\[:checked\]:inline">\s*✓/);
    expect(src("src/components/RoutesView.tsx")).toMatch(/<Check aria-hidden="true"/);
  });
});

describe("3. focus ring: the same teal, 3:1 against the background in both themes", () => {
  it("--focus is the selected teal in both modes", () => {
    expect(modes.light.t.focus).toBe(modes.light.t.selected);
    expect(modes.dark.t.focus).toBe(modes.dark.t.selected);
  });
  for (const [mode, { t }] of Object.entries(modes)) {
    it(`${mode}: 3:1 on the page, the card, the muted surface and the midnight top bar and sidebar`, () => {
      for (const bg of [t.background, t.card, t.muted, MIDNIGHT]) {
        expect(contrastRatio(t.focus, bg), `${t.focus} on ${bg}`).toBeGreaterThanOrEqual(3);
      }
    });
  }
});

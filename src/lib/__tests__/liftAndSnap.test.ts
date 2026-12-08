import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { contrastRatio } from "@/lib/contrast";
import { GLOWS, ROUTE_LINE, SCRIM_ALPHA } from "@/lib/story/landingTheme";

// U37: reusable hover lift and glow, the landing's gentle scroll snap, and the midnight colors. Plain CSS, no JavaScript.
const css = readFileSync("src/app/globals.css", "utf8");
// The body of every rule for `selector` inside the @media block whose condition matches `media` (or outside any block if null).
function rulesIn(media: RegExp, selector: string): string[] {
  const out: string[] = [];
  for (const m of css.matchAll(/@media([^{]+)\{([\s\S]*?)\n\}/g)) {
    if (!media.test(m[1])) continue;
    for (const r of m[2].matchAll(/([^{}]+)\{([^}]*)\}/g)) if (r[1].split(",").map((s) => s.trim()).includes(selector)) out.push(r[2]);
  }
  return out;
}

describe(".lift (cards and secondary buttons)", () => {
  it("lifts about 2 px with a shadow and soft glow on hover, only on devices that hover and only without Reduce Motion", () => {
    const hover = rulesIn(/\(hover:\s*hover\)[\s\S]*prefers-reduced-motion:\s*no-preference/, ".lift:hover").join("");
    expect(hover).toMatch(/transform:\s*translateY\(-2px\)/);
    expect(hover).toMatch(/box-shadow:\s*var\(--shadow-lift\)/);
  });

  it("phones get a press effect instead (no hover on touch screens)", () => {
    const press = rulesIn(/\(hover:\s*none\)[\s\S]*prefers-reduced-motion:\s*no-preference/, ".lift:active").join("");
    expect(press).toMatch(/transform:\s*scale\(0\.98\)/);
  });

  it("Reduce Motion: the glow stays, nothing moves", () => {
    const reduced = rulesIn(/prefers-reduced-motion:\s*reduce/, ".lift:hover").join("");
    expect(reduced).toMatch(/box-shadow:\s*var\(--shadow-lift\)/);
    expect(reduced).not.toMatch(/transform/);
  });

  it("changes take 100 to 160 ms, transform and shadow only", () => {
    const base = /\n\.lift \{([^}]*)\}/.exec(css)![1];
    const ms = [...base.matchAll(/(\d+)ms/g)].map((m) => Number(m[1]));
    expect(ms.length).toBeGreaterThan(0);
    for (const t of ms) expect(t >= 100 && t <= 160, `${t}ms`).toBe(true);
    expect(base).toMatch(/transition-property:\s*transform,\s*box-shadow;/);
  });

  it(".glow adds only the soft glow on hover (the amber buttons already lift and press on their own)", () => {
    const glow = rulesIn(/\(hover:\s*hover\)/, ".glow:hover").join("");
    expect(glow).toMatch(/box-shadow:\s*var\(--shadow-lift\)/);
    expect(glow).not.toMatch(/transform/);
  });

  it("--shadow-lift exists on light pages and on the dark landing", () => {
    expect((css.match(/--shadow-lift:/g) ?? []).length).toBeGreaterThanOrEqual(2);
  });
});

describe("landing scroll snap", () => {
  it("is proximity (gentle), never mandatory, and only on the landing page", () => {
    expect(css).not.toMatch(/scroll-snap-type:[^;]*mandatory/);
    expect(css).toMatch(/html:has\(\.landing-story\)\s*\{[^}]*scroll-snap-type:\s*y proximity/);
  });

  it("each scene snaps to its top, and the footer's end is a snap point too, so the page bottom is never pulled away", () => {
    expect(css).toMatch(/\.story-scene\s*\{[^}]*scroll-snap-align:\s*start/);
    expect(css).toMatch(/\.landing-story footer\s*\{[^}]*scroll-snap-align:\s*end/);
  });

  it("Reduce Motion turns the snap off", () => {
    expect(rulesIn(/prefers-reduced-motion:\s*reduce/, "html:has(.landing-story)").join("")).toMatch(/scroll-snap-type:\s*none/);
  });
});

describe("midnight colors keep AA contrast", () => {
  const MIDNIGHT = "#101820";
  const mix = (a: string, b: string, t: number) => {
    const h = (s: string) => [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16));
    const [x, y] = [h(a), h(b)];
    return `#${x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, "0")).join("")}`;
  };
  const TEXT = { foreground: "#F6F5F0", muted: "#8D9AA4", amber: "#FFBF47", teal: "#1FB5A7" };

  it("glows are small and soft: violet and coral, each at most 22% strength", () => {
    expect(GLOWS.map((g) => g.name).sort()).toEqual(["coral", "violet"]);
    for (const g of GLOWS) expect(g.alpha).toBeLessThanOrEqual(0.22);
  });

  it("the route line is amber into teal", () => {
    expect(ROUTE_LINE.from.toUpperCase()).toBe("#FFBF47");
    expect(ROUTE_LINE.to.toUpperCase()).toBe("#1FB5A7");
  });

  it("all text is 4.5:1 or better over the brightest glow", () => {
    for (const g of GLOWS) {
      const bg = mix(MIDNIGHT, g.color, g.alpha);
      for (const [name, c] of Object.entries(TEXT)) expect(contrastRatio(c, bg), `${name} on ${g.name}`).toBeGreaterThanOrEqual(4.5);
    }
  });

  it("all text is 4.5:1 or better where the route line and a glow pass behind the words (the words sit on a scrim)", () => {
    for (const line of [ROUTE_LINE.from, ROUTE_LINE.to]) {
      for (const g of GLOWS) {
        const behind = mix(mix(MIDNIGHT, g.color, g.alpha), line, ROUTE_LINE.alpha);
        const bg = mix(behind, MIDNIGHT, SCRIM_ALPHA);
        for (const [name, c] of Object.entries(TEXT)) expect(contrastRatio(c, bg), `${name} over ${line} + ${g.name}`).toBeGreaterThanOrEqual(4.5);
      }
    }
  });
});

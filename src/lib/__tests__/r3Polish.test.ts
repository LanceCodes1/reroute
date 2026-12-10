import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { contrastRatio, hexToRgb, luminance } from "@/lib/contrast";

// Round 3 polish (Lance, Dec 9). Color roles: amber = main action, teal-green = the other option, violet = Ari's look only.
const css = readFileSync("src/app/globals.css", "utf8");
const MARKER = "Round 3 polish";

function tokens(selector: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (let at = css.indexOf(`\n${selector} {`); at >= 0; at = css.indexOf(`\n${selector} {`, at + 1)) {
    const blk = css.slice(at, css.indexOf("\n}", at));
    for (const m of blk.matchAll(/--([a-z0-9-]+):\s*(#[0-9a-fA-F]{6})\s*;/g)) out[m[1]] = m[2].toUpperCase();
  }
  return out;
}
const modes = { light: tokens(":root"), dark: tokens(".dark") } as const;

// Color-vision simulation: Machado, Oliveira & Fernandes (2009), severity 1.0, in linear sRGB. Distance: CIEDE2000.
const lin = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const delin = (c: number) => {
  const v = Math.min(1, Math.max(0, c));
  return v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055;
};
const SIM = {
  protanopia: [
    [0.152286, 1.052583, -0.204868],
    [0.114503, 0.786281, 0.099216],
    [-0.003882, -0.048116, 1.051998],
  ],
  deuteranopia: [
    [0.367322, 0.860646, -0.227968],
    [0.280085, 0.672501, 0.047413],
    [-0.01182, 0.04294, 0.968881],
  ],
} as const;
function simulate(hex: string, m: readonly (readonly number[])[]): number[] {
  const v = hexToRgb(hex).map((c) => lin(c / 255));
  return m.map((r) => delin(r[0] * v[0] + r[1] * v[1] + r[2] * v[2]));
}
function lab(rgb: number[]): [number, number, number] {
  const [r, g, b] = rgb.map(lin);
  const f = (t: number) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  const X = (0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.95047;
  const Y = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  const Z = (0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.08883;
  return [116 * f(Y) - 16, 500 * (f(X) - f(Y)), 200 * (f(Y) - f(Z))];
}
function deltaE2000([L1, a1, b1]: number[], [L2, a2, b2]: number[]): number {
  const rad = Math.PI / 180;
  const Cb = (Math.hypot(a1, b1) + Math.hypot(a2, b2)) / 2;
  const G = 0.5 * (1 - Math.sqrt(Cb ** 7 / (Cb ** 7 + 25 ** 7)));
  const [a1p, a2p] = [a1 * (1 + G), a2 * (1 + G)];
  const [C1p, C2p] = [Math.hypot(a1p, b1), Math.hypot(a2p, b2)];
  const hue = (b: number, a: number) => ((Math.atan2(b, a) / rad) % 360 + 360) % 360;
  const [h1p, h2p] = [hue(b1, a1p), hue(b2, a2p)];
  let dh = h2p - h1p;
  if (C1p * C2p === 0) dh = 0;
  else if (dh > 180) dh -= 360;
  else if (dh < -180) dh += 360;
  const dL = L2 - L1;
  const dC = C2p - C1p;
  const dH = 2 * Math.sqrt(C1p * C2p) * Math.sin((dh * rad) / 2);
  const Lb = (L1 + L2) / 2;
  const Cbp = (C1p + C2p) / 2;
  let hb = h1p + h2p;
  if (C1p * C2p !== 0) hb = Math.abs(h1p - h2p) > 180 ? (hb + 360) / 2 : hb / 2;
  const T = 1 - 0.17 * Math.cos((hb - 30) * rad) + 0.24 * Math.cos(2 * hb * rad) + 0.32 * Math.cos((3 * hb + 6) * rad) - 0.2 * Math.cos((4 * hb - 63) * rad);
  const SL = 1 + (0.015 * (Lb - 50) ** 2) / Math.sqrt(20 + (Lb - 50) ** 2);
  const SC = 1 + 0.045 * Cbp;
  const SH = 1 + 0.015 * Cbp * T;
  const RT = -2 * Math.sqrt(Cbp ** 7 / (Cbp ** 7 + 25 ** 7)) * Math.sin(60 * Math.exp(-(((hb - 275) / 25) ** 2)) * rad);
  return Math.sqrt((dL / SL) ** 2 + (dC / SC) ** 2 + (dH / SH) ** 2 + RT * (dC / SC) * (dH / SH));
}

describe("Round 3: the third chart path is teal-green", () => {
  it("deeper in light (the existing teal, same as --teal-text), brighter in dark", () => {
    expect(modes.light["path-3"]).toBe("#00796F");
    expect(modes.light["path-3"]).toBe(modes.light["teal-text"]);
    expect(modes.dark["path-3"]).toBe("#2EC4A0");
  });

  for (const [mode, t] of Object.entries(modes)) {
    it(`${mode}: the green clears 3:1 against the card and the page`, () => {
      expect(contrastRatio(t["path-3"], t.card)).toBeGreaterThanOrEqual(3);
      expect(contrastRatio(t["path-3"], t.background)).toBeGreaterThanOrEqual(3);
    });

    // The old pink's closest pair was 14.0 (dark, protanopia, vs blue). The green must beat that with room to spare.
    for (const [sim, m] of Object.entries(SIM)) {
      it(`${mode}, ${sim}: the green stays distinct from the blue and orange lines (CIEDE2000 at least 15)`, () => {
        for (const other of ["path-1", "path-2"]) {
          const d = deltaE2000(lab(simulate(t["path-3"], m)), lab(simulate(t[other], m)));
          expect(d, `path-3 vs ${other}`).toBeGreaterThanOrEqual(15);
        }
      });
    }
  }
});

describe("Round 3: the 'other option' tokens", () => {
  for (const [mode, t] of Object.entries(modes)) {
    it(`${mode}: a solid teal-green fill with a dark label (AA), and teal-green text and outline (AA on page and card)`, () => {
      expect(luminance(t["alt-foreground"])).toBeLessThan(0.05);
      expect(contrastRatio(t["alt-foreground"], t.alt)).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(t["alt-text"], t.background)).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(t["alt-text"], t.card)).toBeGreaterThanOrEqual(4.5);
    });
  }

  it("are registered with Tailwind", () => {
    for (const name of ["alt", "alt-foreground", "alt-text"]) expect(css).toContain(`--color-${name}: var(--${name});`);
  });

  it("all of Round 3's CSS sits in one labeled block at the end of globals.css", () => {
    const at = css.indexOf(MARKER);
    expect(at).toBeGreaterThan(0);
    expect(css.indexOf(MARKER, at + 1)).toBe(-1);
    for (const name of ["--path-3:", "--alt:", "--alt-foreground:", "--alt-text:", "--color-alt:"]) {
      expect(css.indexOf(name), name).toBeGreaterThan(at);
    }
  });
});

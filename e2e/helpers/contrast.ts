import type { Page } from "@playwright/test";

// R2 Compare: AA checks inside the given roots (same method as release2-contrast.spec.ts). Text: 4.5:1 (3:1 for large
// text). Graphics marked [data-graphic]: their fill (or, when unfilled, their stroke) 3:1 against the background.
// Colors go through a canvas; translucent backgrounds are blended over the first solid one found walking up.
// Limits: background-color only (no gradients or images), element opacity ignored.
export async function contrastFailures(page: Page, selector: string) {
  return page.evaluate((sel) => {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 1;
    const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
    const rgba = (css: string): [number, number, number, number] => {
      ctx.clearRect(0, 0, 1, 1);
      ctx.fillStyle = "#000";
      ctx.fillStyle = css;
      ctx.fillRect(0, 0, 1, 1);
      const [r, g, b, a] = ctx.getImageData(0, 0, 1, 1).data;
      return [r, g, b, a / 255];
    };
    const lum = ([r, g, b]: number[]) => {
      const f = (c: number) => ((c /= 255) <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
      return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
    };
    const ratio = (a: number[], b: number[]) => {
      const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m);
      return (x + 0.05) / (y + 0.05);
    };
    const blend = (top: number[], under: number[]) => [0, 1, 2].map((i) => top[i] * top[3] + under[i] * (1 - top[3]));
    const backgroundOf = (el: Element | null): number[] => {
      const layers: number[][] = [];
      for (let e = el; e; e = e.parentElement) {
        const c = rgba(getComputedStyle(e).backgroundColor);
        if (c[3] > 0) layers.push(c);
        if (c[3] >= 1) break;
      }
      let bg = layers.length && layers[layers.length - 1][3] >= 1 ? layers.pop()!.slice(0, 3) : rgba(getComputedStyle(document.body).backgroundColor).slice(0, 3);
      for (const l of layers.reverse()) bg = blend(l, bg);
      return bg;
    };
    const fails: string[] = [];
    const perRoot: number[] = [];
    for (const root of document.querySelectorAll(sel)) {
      if ((root as HTMLElement).getBoundingClientRect().height === 0) continue;
      let checked = 0;
      for (const el of [root, ...root.querySelectorAll("*")] as HTMLElement[]) {
        const own = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent!.trim());
        const r = el.getBoundingClientRect();
        if (!own || r.width === 0 || r.height === 0 || getComputedStyle(el).visibility === "hidden" || el.closest(".sr-only")) continue;
        const cs = getComputedStyle(el);
        const bg = backgroundOf(el);
        const fg = blend(rgba(cs.color), bg);
        const size = parseFloat(cs.fontSize);
        const need = size >= 24 || (size >= 18.66 && parseInt(cs.fontWeight) >= 700) ? 3 : 4.5;
        const got = ratio(fg, bg);
        checked++;
        if (got < need) fails.push(`${got.toFixed(2)} < ${need}: "${el.textContent!.trim().slice(0, 40)}"`);
      }
      for (const g of root.querySelectorAll("[data-graphic]")) {
        const cs = getComputedStyle(g);
        const paint = cs.fill !== "none" ? cs.fill : cs.stroke;
        const got = ratio(rgba(paint), backgroundOf(g.closest("svg")!.parentElement));
        checked++;
        if (got < 3) fails.push(`graphic ${got.toFixed(2)} < 3`);
      }
      perRoot.push(checked);
    }
    return { fails, perRoot };
  }, selector);
}

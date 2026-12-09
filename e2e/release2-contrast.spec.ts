import { expect, test, type Page } from "@playwright/test";
import { openAriSignedIn } from "./helpers/ariSignedIn";

// Release 2: the new Ari cards (U48) and Compare boxes and source line (U49) meet WCAG AA in light and dark, at 390 and
// 1280. Every visible text inside them: 4.5:1 (3:1 for large text: 24 px+, or 18.66 px+ bold). Path markers: 3:1
// (graphics). Colors are read through a canvas, so any CSS color format works; translucent colors are blended over the
// first solid background found walking up. Limits: only background-color is read (no gradients or background images), and
// element opacity is ignored; none of the areas checked here use those. No Ari call, no database writes (signed in, nothing is asked).
const ARI = "/ari?ids=prog-cashout-crew,prog-night-aide,prog-peer-support";
const COMPARE = "/compare?ids=prog-cashout-crew,prog-night-aide,prog-peer-support";
const THEMES = ["light", "dark"] as const;
const SCREENS = [
  { width: 390, height: 844 },
  { width: 1280, height: 800 },
];

async function useTheme(page: Page, theme: (typeof THEMES)[number]) {
  await page.addInitScript((t) => window.localStorage.setItem("reroute.theme", t), theme);
}

// Lowest-contrast failures inside the given roots (empty = all pass).
async function contrastFailures(page: Page, selector: string) {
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
    // The background behind an element: stack translucent layers up to the first solid one (the page if none).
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
    let checked = 0;
    const perRoot: number[] = [];
    for (const root of document.querySelectorAll(sel)) {
      if ((root as HTMLElement).getBoundingClientRect().height === 0) continue;
      const before = checked;
      // Text: every element with its own visible text.
      for (const el of [root, ...root.querySelectorAll("*")] as HTMLElement[]) {
        const own = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent!.trim());
        const r = el.getBoundingClientRect();
        if (!own || r.width === 0 || r.height === 0 || getComputedStyle(el).visibility === "hidden") continue;
        if (el.closest(".sr-only")) continue;
        const cs = getComputedStyle(el);
        const bg = backgroundOf(el);
        const fg = blend(rgba(cs.color), bg);
        const size = parseFloat(cs.fontSize);
        const large = size >= 24 || (size >= 18.66 && parseInt(cs.fontWeight) >= 700);
        const need = large ? 3 : 4.5;
        const got = ratio(fg, bg);
        checked++;
        if (got < need) fails.push(`${got.toFixed(2)} < ${need}: "${el.textContent!.trim().slice(0, 40)}"`);
      }
      // Graphics: the path markers against their card.
      for (const mark of root.querySelectorAll("svg[aria-hidden] :is(circle, rect, polygon)")) {
        const fill = rgba(getComputedStyle(mark).fill);
        const bg = backgroundOf(mark.closest("svg")!.parentElement);
        const got = ratio(fill, bg);
        checked++;
        if (got < 3) fails.push(`marker ${got.toFixed(2)} < 3`);
      }
      perRoot.push(checked - before);
    }
    return { fails, checked, perRoot };
  }, selector);
}

for (const theme of THEMES) {
  for (const s of SCREENS) {
    test(`${theme} at ${s.width}: Ari's signed-out cards meet AA`, async ({ page }) => {
      await useTheme(page, theme);
      await page.setViewportSize(s);
      await page.goto(ARI);
      await page.locator('[data-ari-mode="signed-out"]').filter({ visible: true }).waitFor();
      await page.waitForTimeout(6_000); // the sign-in glow has finished (3 × 1.8 s)
      expect(await page.evaluate(() => document.documentElement.classList.contains("dark"))).toBe(theme === "dark");
      const r = await contrastFailures(page, 'main [data-ari-mode="signed-out"], main section[aria-labelledby="ari-panel-title"] > p');
      expect(r.checked).toBeGreaterThan(10);
      expect(r.perRoot.length, "the cards and the AI-explainer note were all found").toBe(2);
      expect(Math.min(...r.perRoot)).toBeGreaterThan(0);
      expect(r.fails).toEqual([]);
    });

    test(`${theme} at ${s.width}: Compare's three boxes and the counts line meet AA`, async ({ page }) => {
      await useTheme(page, theme);
      await page.setViewportSize(s);
      await page.goto(COMPARE);
      await page.locator("main [role=group][aria-labelledby^=dash-]").filter({ visible: true }).first().waitFor();
      expect(await page.evaluate(() => document.documentElement.classList.contains("dark"))).toBe(theme === "dark");
      const r = await contrastFailures(page, 'main [role=group][aria-labelledby^=dash-], main section[aria-labelledby="counts-source-title"]');
      expect(r.checked).toBeGreaterThan(30);
      expect(r.perRoot.length, "three boxes and the counts line were all found").toBe(4);
      expect(Math.min(...r.perRoot)).toBeGreaterThan(0);
      expect(r.fails).toEqual([]);
    });
  }

  test(`${theme}: Ari's signed-in typing box meets AA (390 and 1280)`, async ({ page }) => {
    await useTheme(page, theme);
    await openAriSignedIn(page, ARI);
    for (const s of SCREENS) {
      await page.setViewportSize(s);
      await page.waitForTimeout(300);
      const r = await contrastFailures(page, 'main [data-ari-mode="signed-in"]');
      expect(r.checked).toBeGreaterThan(5);
      expect(r.perRoot).toHaveLength(1);
      expect(r.fails, `${s.width}`).toEqual([]);
    }
  });
}

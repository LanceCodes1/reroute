import { expect, test, type Locator, type Page } from "@playwright/test";

// Hero art (Lance's approved "Four Roads" pictures): the right picture at each size, no layout jump, and the hero's words
// and buttons readable (AA) over the REAL picture, measured at the brightest spot behind each one.
const SIZES = [
  { width: 390, height: 844, picture: "mobile" },
  { width: 768, height: 1024, picture: "desktop" },
  { width: 1280, height: 800, picture: "desktop" },
  { width: 1440, height: 900, picture: "desktop" },
] as const;

const hero = (page: Page) => page.locator('[data-scene="hero"]').filter({ visible: true });
const art = (page: Page) => hero(page).locator("[data-hero-media] img").filter({ visible: true });

async function loadWithArt(page: Page) {
  await page.goto("/");
  await expect(art(page)).toHaveCount(1);
  await art(page).evaluate((img: HTMLImageElement) => (img.complete && img.naturalWidth > 0 ? undefined : img.decode()));
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  await page.waitForTimeout(300);
}

// The lowest contrast between an element's text color and every pixel behind its words (the words hidden for the shot).
// Text: measured behind each line of words (the text's own line boxes, not empty space beside it). Buttons: the whole
// button, trimmed by `inset` so the rounded corners (where the picture shows outside the button) are left out.
async function lowestContrast(page: Page, el: Locator, inset?: { x: number; y: number }): Promise<number> {
  // The computed color can be any CSS color form (oklab with alpha, for example); a canvas turns it into RGBA.
  const rgba = await el.evaluate((e) => {
    const c = document.createElement("canvas");
    c.width = c.height = 1;
    const ctx = c.getContext("2d")!;
    ctx.fillStyle = getComputedStyle(e).color;
    ctx.fillRect(0, 0, 1, 1);
    const [r, g, b, a] = ctx.getImageData(0, 0, 1, 1).data;
    return [r, g, b, a / 255];
  });
  const rects = inset
    ? [await el.boundingBox().then((b) => ({ x: b!.x + inset.x, y: b!.y + inset.y, width: b!.width - inset.x * 2, height: b!.height - inset.y * 2 }))]
    : await el.evaluate((e) => {
        const range = document.createRange();
        range.selectNodeContents(e);
        return [...range.getClientRects()].filter((r) => r.width > 1 && r.height > 1).map((r) => ({ x: r.x, y: r.y, width: r.width, height: r.height }));
      });
  await el.evaluate((e) => e.setAttribute("data-measuring", ""));
  // Vercel's preview toolbar (<vercel-live-feedback>, previews only, never production) can sit over the button at 390 px;
  // hide only that element so the screenshot shows our page (Lance approved, Dec 8; see docs/logs/release-2.md).
  await page.addStyleTag({ content: "vercel-live-feedback { display: none !important; }" });
  await page.addStyleTag({ content: "[data-measuring], [data-measuring] * { color: transparent !important; text-shadow: none !important; transition: none !important; }" });
  let lowest = Infinity;
  for (const clip of rects) {
    const png = (await page.screenshot({ clip })).toString("base64");
    const score = await page.evaluate(
      async ({ png, rgba }) => {
        const img = new Image();
        img.src = `data:image/png;base64,${png}`;
        await img.decode();
        const c = document.createElement("canvas");
        c.width = img.width;
        c.height = img.height;
        const ctx = c.getContext("2d")!;
        ctx.drawImage(img, 0, 0);
        const d = ctx.getImageData(0, 0, c.width, c.height).data;
        const [r, g, b, a] = rgba;
        const lin = (v: number) => ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
        const lum = (x: number, y: number, z: number) => 0.2126 * lin(x) + 0.7152 * lin(y) + 0.0722 * lin(z);
        let min = Infinity;
        for (let i = 0; i < d.length; i += 4) {
          const bg = [d[i], d[i + 1], d[i + 2]];
          const fg = [r, g, b].map((t, k) => t * a + bg[k] * (1 - a)); // translucent text blends with what's behind it
          const l1 = lum(fg[0], fg[1], fg[2]);
          const l2 = lum(bg[0], bg[1], bg[2]);
          min = Math.min(min, (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05));
        }
        return min;
      },
      { png, rgba },
    );
    lowest = Math.min(lowest, score);
  }
  await el.evaluate((e) => e.removeAttribute("data-measuring"));
  return lowest;
}

for (const size of SIZES) {
  test.describe(`${size.width}×${size.height}`, () => {
    test.use({ viewport: { width: size.width, height: size.height } });

    test(`only the ${size.picture} picture loads, early, with empty alt text`, async ({ page }) => {
      const asked: string[] = [];
      page.on("request", (r) => {
        if (/reroute-hero-(desktop|mobile)/.test(decodeURIComponent(r.url()))) asked.push(decodeURIComponent(r.url()));
      });
      await loadWithArt(page);
      const other = size.picture === "mobile" ? "desktop" : "mobile";
      expect(asked.some((u) => u.includes(`reroute-hero-${size.picture}`)), asked.join("\n")).toBe(true);
      expect(asked.filter((u) => u.includes(`reroute-hero-${other}`)), `the ${other} picture must not download`).toEqual([]);
      const img = art(page);
      expect(await img.evaluate((i: HTMLImageElement) => i.currentSrc)).toMatch(new RegExp(`reroute-hero-${size.picture}`));
      await expect(img).toHaveAttribute("alt", "");
      expect(await img.getAttribute("loading")).not.toBe("lazy");
      expect(await img.getAttribute("fetchpriority")).toBe("high");
    });

    test("the art fills the hero (the roads stay in view), with no layout jump; the next section still peeks in", async ({ page }) => {
      await page.addInitScript(() => {
        const w = window as unknown as { __cls: number };
        w.__cls = 0;
        new PerformanceObserver((list) => {
          for (const e of list.getEntries() as unknown as { value: number; hadRecentInput: boolean }[]) if (!e.hadRecentInput) w.__cls += e.value;
        }).observe({ type: "layout-shift", buffered: true });
      });
      await loadWithArt(page);
      const h = (await hero(page).boundingBox())!;
      const a = (await art(page).boundingBox())!;
      expect(a.width).toBeGreaterThanOrEqual(h.width - 1);
      expect(a.height).toBeGreaterThanOrEqual(h.height - 1);
      expect(await page.evaluate(() => (window as unknown as { __cls: number }).__cls)).toBeLessThan(0.02);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
      // Changed Dec 14, 2026 (a-video-embed, Lance approved): the story video is on, so the landing and sidebar now include it. The story spot is the section right below the hero now (was the flyers).
      const next = (await page.locator('[data-scene="story"] [data-scene-content]').filter({ visible: true }).boundingBox())!;
      expect(next.y).toBeLessThan(size.height);
    });

    test("the hero's words and buttons pass AA over the real picture, at the brightest spot behind each", async ({ page }) => {
      await loadWithArt(page);
      const h = hero(page);
      const checks: [string, Locator, number, { x: number; y: number }?][] = [
        ["Sample data label", h.getByText("Sample data, not real opportunities.", { exact: true }), 4.5],
        ["headline (large text)", h.locator("h1"), 3],
        // Dec 11, 2026 (Lance approved): the hero subline changed; this locator pinned the old words. Same 4.5 bar.
        ["lead", h.getByText("Paid programs for people coming home.", { exact: false }), 4.5],
        ["Explore programs", h.getByRole("link", { name: "Explore programs" }), 4.5, { x: 18, y: 6 }],
        ["See an example comparison", h.getByRole("link", { name: "See an example comparison" }), 4.5, { x: 18, y: 6 }],
      ];
      const scores: string[] = [];
      for (const [name, el, need, inset] of checks) {
        const score = await lowestContrast(page, el, inset);
        scores.push(`${name}: ${score.toFixed(2)}`);
        expect(score, `${name} at ${size.width}×${size.height} (lowest ${score.toFixed(2)}, needs ${need})`).toBeGreaterThanOrEqual(need);
      }
      console.log(`CONTRAST ${size.width}x${size.height} ${scores.join(" · ")}`);
    });
  });
}

test.describe("Reduce Motion", () => {
  test.use({ reducedMotion: "reduce", viewport: { width: 390, height: 844 } });

  test("the art shows and nothing in the hero moves", async ({ page }) => {
    await loadWithArt(page);
    const moving = await hero(page).evaluate((h) => [...h.querySelectorAll("*")].filter((e) => getComputedStyle(e).animationName !== "none").length);
    expect(moving).toBe(0);
  });
});

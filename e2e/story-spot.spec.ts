import { expect, test, type Page } from "@playwright/test";

// a-video-polish (Lance, Dec 14): the story spot lines up with the hero, and /#story (fresh load, About, sidebar) lands
// with the story heading just under the top bar, after hydration too. Runs only when a story video ID is set (shipped).
const HEADING = "#story-video-title";
const geo = (page: Page) =>
  page.evaluate((sel) => {
    const bar = [...document.querySelectorAll("header")].find((h) => (h as HTMLElement).offsetParent !== null)!.getBoundingClientRect().bottom;
    const h2 = document.querySelector(sel)!.getBoundingClientRect();
    return { bar, top: h2.top };
  }, HEADING);
async function expectUnderBar(page: Page, label: string) {
  // Sampled over 2.5 s so a late layout shift or hydration can't move it after the first look.
  for (const wait of [300, 1000, 1200]) {
    await page.waitForTimeout(wait);
    const { bar, top } = await geo(page);
    expect(top, `${label}: heading under the bar`).toBeGreaterThanOrEqual(bar - 1);
    expect(top - bar, `${label}: heading just under the bar`).toBeLessThanOrEqual(24);
  }
}

for (const size of [{ width: 1280, height: 800 }, { width: 1440, height: 900 }, { width: 390, height: 844 }]) {
  test.describe(`${size.width}`, () => {
    test.use({ viewport: size });

    test("the story heading lines up with the hero title; the player is at most 896 px and left-aligned under it", async ({ page }) => {
      await page.goto("/");
      await page.waitForTimeout(800);
      const x = await page.evaluate(() => {
        const r = (s: string) => document.querySelector(s)!.getBoundingClientRect();
        return { h1: r("#story-hero").left, h2: r("#story-video-title").left, fig: r("section#story figure").left, figW: r("section#story figure").width };
      });
      expect(Math.abs(x.h2 - x.h1)).toBeLessThanOrEqual(1);
      expect(Math.abs(x.fig - x.h2)).toBeLessThanOrEqual(1);
      expect(x.figW).toBeLessThanOrEqual(896);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    });

    test("/#story on a fresh load: the heading lands just under the top bar and stays there", async ({ page }) => {
      await page.goto("/#story");
      await expectUnderBar(page, "fresh load");
    });

    test("/#story from About's link: the heading lands just under the top bar", async ({ page }) => {
      await page.goto("/about");
      await page.waitForTimeout(800);
      await page.getByRole("link", { name: "Watch the 2-minute story" }).click();
      await page.waitForURL(/\/#story$/);
      await expectUnderBar(page, "from About");
    });

    if (size.width >= 768) {
      test("/#story from the sidebar: the heading lands just under the top bar", async ({ page }) => {
        await page.goto("/programs");
        await page.waitForTimeout(800);
        await page.getByRole("complementary", { name: "Sidebar" }).getByRole("link", { name: "Watch the story", exact: true }).click();
        await page.waitForURL(/\/#story$/);
        await expectUnderBar(page, "from the sidebar");
      });
    }

    test("a visitor who scrolls right away is never pulled back", async ({ page }) => {
      await page.goto("/#story");
      await page.waitForTimeout(150);
      await page.mouse.wheel(0, 600);
      await page.waitForTimeout(2500);
      const { bar, top } = await geo(page);
      expect(top - bar).toBeLessThan(-200);
    });
  });
}

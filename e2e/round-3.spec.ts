import { expect, test, type Page } from "@playwright/test";

// Round 3 (Release 6): headshot, Portfolio, the "isn't" strip, and the story video. 390 and 1280, light and dark.
// The story-video tests run only against a local build made with STORY_VIDEO_ID_TEST set (also set when running this file);
// the shipped build has an empty ID, so the other half checks that nothing shows.
const WITH_VIDEO = !!process.env.STORY_VIDEO_ID_TEST;
const SIZES = [
  { name: "390", width: 390, height: 844 },
  { name: "1280", width: 1280, height: 800 },
] as const;
const THEMES = ["light", "dark"] as const;
const GOOGLE_VIDEO = /(youtube|youtube-nocookie|googlevideo|ytimg|google|gstatic|doubleclick)\./i;

async function open(page: Page, path: string, theme: (typeof THEMES)[number]) {
  await page.addInitScript((t) => localStorage.setItem("reroute.theme", t), theme);
  await page.goto(path);
  await page.locator("h1").filter({ visible: true }).first().waitFor();
  await page.waitForTimeout(500);
}
const noSideScroll = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);

for (const size of SIZES) {
  for (const theme of THEMES) {
    test.describe(`${size.name} ${theme}`, () => {
      test.use({ viewport: { width: size.width, height: size.height } });

      test("creator: headshot with alt text in a rounded square, Portfolio opens in a new tab, no LinkedIn", async ({ page }) => {
        await open(page, "/about/creator", theme);
        const photo = page.getByRole("img", { name: "Lance Gonzalez, creator of Reroute." });
        await expect(photo).toBeVisible();
        expect(await photo.evaluate((i: HTMLImageElement) => i.complete && i.naturalWidth > 0)).toBe(true);
        const slot = (await photo.locator("xpath=..").boundingBox())!;
        expect(Math.abs(slot.width - slot.height)).toBeLessThan(2); // square
        if (size.width === 390) expect(slot.width).toBeLessThanOrEqual(280);
        else expect(Math.round(slot.width)).toBe(240);
        expect(await photo.locator("xpath=..").evaluate((e) => parseFloat(getComputedStyle(e).borderTopLeftRadius))).toBeGreaterThan(8);
        await expect(page.getByText("LG", { exact: true })).toHaveCount(0);
        const portfolio = page.getByRole("link", { name: "Portfolio" });
        await expect(portfolio).toHaveAttribute("href", "https://lance-gonzalez-portfolio.vercel.app/");
        await expect(portfolio).toHaveAttribute("target", "_blank");
        await expect(page.getByRole("link", { name: "LinkedIn" })).toHaveCount(0);
        expect(await noSideScroll(page)).toBe(true);
      });

      test("landing: the 'isn't' strip is always visible, one row from sm up, stacked on phones", async ({ page }) => {
        await open(page, "/", theme);
        const strip = page.getByRole("list", { name: "What Reroute isn't" });
        await strip.scrollIntoViewIfNeeded();
        await expect(strip.getByRole("listitem")).toHaveText(["Not a job board", "Doesn't rank or pick for you", "Not a case manager"]);
        for (const li of await strip.getByRole("listitem").all()) await expect(li).toBeVisible();
        const tops = await strip.getByRole("listitem").evaluateAll((els) => els.map((e) => Math.round(e.getBoundingClientRect().top)));
        if (size.width >= 640) expect(new Set(tops).size).toBe(1);
        else expect(new Set(tops).size).toBe(3);
        // Above the folded panel, below the "No rankings" line.
        const order = await page.evaluate(() => {
          const line = [...document.querySelectorAll("p")].find((p) => p.textContent === "No rankings. No pressure. You decide.")!;
          const ul = document.querySelector('ul[aria-label="What Reroute isn\'t"]')!;
          const details = ul.parentElement!.querySelector("details")!;
          return [line.compareDocumentPosition(ul), ul.compareDocumentPosition(details)];
        });
        expect(order[0] & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
        expect(order[1] & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
        expect(await page.locator("details").first().evaluate((d: HTMLDetailsElement) => d.open)).toBe(false);
        expect(await noSideScroll(page)).toBe(true);
      });

      if (!WITH_VIDEO) {
        test("empty story ID: no card, no section, no links anywhere", async ({ page }) => {
          await open(page, "/", theme);
          await expect(page.getByText("Watch the story")).toHaveCount(0);
          await expect(page.getByRole("link", { name: "Story", exact: true })).toHaveCount(0);
          await open(page, "/about", theme);
          await expect(page.locator("#story")).toHaveCount(0);
          await expect(page.getByRole("button", { name: /Play/ })).toHaveCount(0);
          await expect(page.locator("iframe")).toHaveCount(0);
          await expect(page.getByRole("link", { name: /Watch the story/ })).toHaveCount(0);
        });
      } else {
        test("story: links, card, no YouTube or Google request before Play, nocookie embed with captions after", async ({ page }) => {
          const hits: string[] = [];
          await page.route(GOOGLE_VIDEO, (route) => {
            hits.push(route.request().url());
            return route.abort();
          });
          const title = "Reroute: See where it leads";

          // Landing: "▶ Story" in the bar (sm up only), card between Meet Ari and the last call to action.
          await open(page, "/", theme);
          const bar = page.locator("header nav").first().getByRole("link", { name: "Story", exact: true });
          if (size.width >= 640) {
            await expect(bar).toBeVisible();
            await expect(bar).toHaveAttribute("href", "/about#story");
            expect(await bar.evaluate((a) => a.querySelector('[aria-hidden="true"]')?.textContent)).toBe("▶");
          } else await expect(bar).toBeHidden();
          const scenes = await page.locator("[data-scene]").evaluateAll((els) => els.map((e) => e.getAttribute("data-scene")));
          expect(scenes.indexOf("story")).toBe(scenes.indexOf("ari") + 1);
          expect(scenes.indexOf("start")).toBe(scenes.indexOf("story") + 1);
          const card = page.locator('[data-scene="story"]');
          await expect(card.getByRole("heading", { name: title })).toBeVisible();
          const watch = card.getByRole("link", { name: "Watch the story", exact: true });
          await expect(watch).toHaveAttribute("href", "/about#story");

          // App shell: sidebar (md up) has "Watch the story" between What's next and Meet the creator.
          await open(page, "/programs", theme);
          if (size.width >= 768) {
            const labels = await page.getByRole("complementary", { name: "Sidebar" }).getByRole("link").allInnerTexts();
            const i = labels.findIndex((l) => l.includes("What's next"));
            expect(labels[i + 1]).toContain("Watch the story");
            expect(labels[i + 2]).toContain("Meet the creator");
            const link = page.getByRole("complementary", { name: "Sidebar" }).getByRole("link", { name: "Watch the story", exact: true });
            await expect(link).toHaveAttribute("href", "/about#story");
          }

          // About #story: poster and Play; nothing from YouTube or Google until the click.
          await open(page, "/about#story", theme);
          const section = page.locator("section#story");
          await expect(section.getByRole("heading", { name: title })).toBeVisible();
          await expect(section.locator("iframe")).toHaveCount(0);
          await expect(section.getByRole("button", { name: /Play/ })).toBeVisible();
          await page.waitForTimeout(800);
          expect(hits, "requests to YouTube/Google before Play").toEqual([]);

          await section.getByRole("button", { name: /Play/ }).click();
          const frame = section.locator("iframe");
          await expect(frame).toHaveAttribute("title", title);
          const src = new URL((await frame.getAttribute("src"))!);
          expect(src.origin).toBe("https://www.youtube-nocookie.com");
          expect(src.searchParams.get("cc_load_policy")).toBe("1");
          expect(src.searchParams.get("cc_lang_pref")).toBe("en");
          expect(src.searchParams.get("autoplay")).toBe("1");
          expect(src.searchParams.get("rel")).toBe("0");
          expect(await noSideScroll(page)).toBe(true);
        });
      }
    });
  }
}

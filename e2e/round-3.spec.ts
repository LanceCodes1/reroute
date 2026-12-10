import { expect, test, type Page } from "@playwright/test";
import { contrastFailures } from "./helpers/contrast";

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

      // Round 3 design fix (Lance approved Dec 9): centered header, 4:5 portrait (280 px wide, up to 280 on phones, 20 px corners),
      // name, title and the Portfolio pill centered under it; the story text stays left-aligned. Was: rounded square beside the name.
      test("creator: centered 4:5 headshot, name, title and Portfolio pill under it; story text left-aligned", async ({ page }) => {
        await open(page, "/about/creator", theme);
        const photo = page.getByRole("img", { name: "Lance Gonzalez, creator of Reroute." });
        await expect(photo).toBeVisible();
        expect(await photo.evaluate((i: HTMLImageElement) => i.complete && i.naturalWidth > 0)).toBe(true);
        const frame = photo.locator("xpath=..");
        const fb = (await frame.boundingBox())!;
        expect(Math.abs(fb.width * 5 - fb.height * 4)).toBeLessThan(6); // 4:5
        if (size.width === 390) expect(fb.width).toBeLessThanOrEqual(280);
        else expect(Math.round(fb.width)).toBe(280);
        expect(await frame.evaluate((e) => parseFloat(getComputedStyle(e).borderTopLeftRadius))).toBe(20);
        expect(await photo.evaluate((i) => getComputedStyle(i).objectPosition)).toBe("50% 0%");
        // Centered on the page column.
        const h1 = page.getByRole("heading", { level: 1, name: "Meet the creator" });
        const h1b = (await h1.boundingBox())!;
        const pageCenter = (b: { x: number; width: number }) => b.x + b.width / 2;
        const name = page.getByText("Lance Gonzalez", { exact: true });
        const title = page.getByText("AI practitioner and reentry technologist", { exact: true });
        const portfolio = page.getByRole("link", { name: "Portfolio" });
        const boxes = [fb, (await name.boundingBox())!, (await title.boundingBox())!, (await portfolio.boundingBox())!];
        for (const b of boxes) expect(Math.abs(pageCenter(b) - pageCenter(boxes[0]))).toBeLessThan(3);
        // Order down the page: photo, name, title, Portfolio.
        const tops = boxes.map((b) => b.y);
        expect([...tops].sort((a, b) => a - b)).toEqual(tops);
        expect(tops[0] + boxes[0].height).toBeLessThanOrEqual(tops[1] + 1);
        // Portfolio pill: pill shape, same color as the heading for text and border, a light tint inside, AA, new tab.
        expect(await portfolio.evaluate((a) => parseFloat(getComputedStyle(a).borderTopLeftRadius))).toBeGreaterThanOrEqual(22);
        const same = await page.evaluate(() => {
          const h = getComputedStyle(document.querySelector("h1")!).color;
          const a = getComputedStyle([...document.querySelectorAll("a")].find((x) => x.textContent === "Portfolio")!);
          return { h, text: a.color, border: a.borderTopColor, bg: a.backgroundColor };
        });
        expect(same.text).toBe(same.h);
        expect(same.border).toBe(same.h);
        expect(same.bg).not.toBe("rgba(0, 0, 0, 0)"); // a tint inside
        await expect(portfolio).toHaveAttribute("href", "https://lance-gonzalez-portfolio.vercel.app/");
        await expect(portfolio).toHaveAttribute("target", "_blank");
        await expect(page.getByRole("link", { name: "LinkedIn" })).toHaveCount(0);
        await expect(page.locator("figcaption")).toHaveCount(0);
        const cf = await contrastFailures(page, "header");
        expect(cf.fails).toEqual([]);
        expect(cf.perRoot.every((n) => n > 0)).toBe(true);
        // Story text below stays left-aligned.
        const align = await page.getByText("Lance Gonzalez is an AI practitioner and reentry technologist.", { exact: false }).first().evaluate((e) => getComputedStyle(e).textAlign);
        expect(["start", "left"]).toContain(align);
        expect(h1b.width).toBeGreaterThan(0);
        expect(await noSideScroll(page)).toBe(true);
      });

      // Round 3 design fix (Lance approved Dec 9): the strip became three cards (label above, 3-column grid, stacked on phones),
      // in the road-stop cards' style, each with an icon in a neutral circle, a title and one line. Was: a plain row of three items.
      test("landing: 'What Reroute isn't' is a label and three cards, with a lift on hover and focus, AA", async ({ page }) => {
        await open(page, "/", theme);
        const strip = page.getByRole("list", { name: "What Reroute isn't" });
        await strip.scrollIntoViewIfNeeded();
        await expect(page.getByText("What Reroute isn't", { exact: true }).filter({ visible: true }).first()).toBeVisible();
        const cards = strip.getByRole("listitem");
        const CARDS = [
          ["Not a job board", "You can't apply here. It shows where programs led."],
          ["Doesn't rank or pick for you", "No scores, no 'best program.' You decide."],
          ["Not a case manager", "Use it with your navigator, not instead."],
        ];
        await expect(cards).toHaveCount(3);
        for (let i = 0; i < 3; i++) {
          await expect(cards.nth(i).getByRole("heading", { level: 3, name: CARDS[i][0], exact: true })).toBeVisible();
          await expect(cards.nth(i).getByText(CARDS[i][1], { exact: true })).toBeVisible();
        }
        const boxes = await cards.evaluateAll((els) => els.map((e) => e.getBoundingClientRect()).map((r) => ({ x: Math.round(r.x), y: Math.round(r.y), w: r.width })));
        if (size.width >= 768) {
          expect(new Set(boxes.map((b) => b.y)).size).toBe(1); // one row of 3 columns
          expect(new Set(boxes.map((b) => b.x)).size).toBe(3);
        } else {
          expect(new Set(boxes.map((b) => b.x)).size).toBe(1); // stacked
          expect(new Set(boxes.map((b) => b.y)).size).toBe(3);
        }
        // Same surface, border and radius as a road-stop card.
        const look = (el: Element) => {
          const s = getComputedStyle(el);
          return { bg: s.backgroundColor, border: s.borderTopColor, bw: s.borderTopWidth, r: s.borderTopLeftRadius, shadow: s.boxShadow };
        };
        const road = await page.locator('[data-scene="how"] a.lift').first().evaluate(look);
        for (const c of await cards.all()) expect(await c.evaluate(look)).toEqual(road);
        // Icon in a soft neutral circle (no amber, no green): the circle's color has almost no saturation.
        for (const c of await cards.all()) {
          const circle = c.locator("[data-icon-circle]");
          await expect(circle).toHaveCount(1);
          await expect(circle.locator("svg")).toHaveCount(1);
          expect(await circle.evaluate((e) => parseFloat(getComputedStyle(e).borderTopLeftRadius))).toBeGreaterThan(10);
          const rgb = await circle.evaluate((e) => {
            const c = document.createElement("canvas");
            c.width = c.height = 1;
            const x = c.getContext("2d")!;
            x.fillStyle = getComputedStyle(e).backgroundColor;
            x.fillRect(0, 0, 1, 1);
            return [...x.getImageData(0, 0, 1, 1).data].slice(0, 3);
          });
          expect(Math.max(...rgb) - Math.min(...rgb), "circle is neutral").toBeLessThan(40);
        }
        // Below the "No rankings" line, above the "Why we built Reroute" button; no fold anywhere.
        const order = await page.evaluate(() => {
          const line = [...document.querySelectorAll("p")].find((p) => p.textContent === "No rankings. No pressure. You decide.")!;
          const ul = document.querySelector('ul[aria-label="What Reroute isn\'t"]')!;
          const why = [...document.querySelectorAll("a")].find((a) => a.textContent === "Why we built Reroute")!;
          return [line.compareDocumentPosition(ul), ul.compareDocumentPosition(why)];
        });
        expect(order[0] & 4).toBeTruthy();
        expect(order[1] & 4).toBeTruthy();
        await expect(page.locator("details")).toHaveCount(0);
        const cf = await contrastFailures(page, 'ul[aria-label="What Reroute isn\'t"]');
        expect(cf.fails).toEqual([]);
        expect(cf.perRoot[0]).toBeGreaterThan(0);

        // Keyboard focus: the same lift and glow as the other landing cards.
        const first = cards.first();
        const rest = await first.evaluate((e) => getComputedStyle(e).boxShadow);
        await first.focus();
        await expect.poll(() => first.evaluate((e) => getComputedStyle(e).boxShadow)).not.toBe(rest);
        expect(await first.evaluate((e) => getComputedStyle(e).outlineStyle)).not.toBe("none");
        if (size.width >= 768) {
          // Hover (mouse only): rises 2 px; Reduce Motion: glow but no movement.
          await page.locator("body").focus();
          await cards.nth(1).hover();
          await expect.poll(() => cards.nth(1).evaluate((e) => getComputedStyle(e).transform)).not.toBe("none");
          await page.emulateMedia({ reducedMotion: "reduce" });
          await page.mouse.move(0, 0);
          await cards.nth(2).hover();
          await expect.poll(() => cards.nth(2).evaluate((e) => getComputedStyle(e).boxShadow)).not.toBe(rest);
          expect(await cards.nth(2).evaluate((e) => getComputedStyle(e).transform)).toBe("none");
        }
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

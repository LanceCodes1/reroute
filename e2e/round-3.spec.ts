import { expect, test, type Page } from "@playwright/test";
import { contrastFailures } from "./helpers/contrast";
import { STORY_VIDEO_ID } from "../src/lib/storyVideo";

// Round 3 (Release 6): headshot, Portfolio, the "isn't" strip, and the story video. 390 and 1280, light and dark.
// The story-video tests follow the shipped ID (set since Dec 14, Lance) or STORY_VIDEO_ID_TEST on a local build; the
// "empty story ID" half runs only when neither is set.
const WITH_VIDEO = !!(STORY_VIDEO_ID || process.env.STORY_VIDEO_ID_TEST);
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
        // Dec 11 (Lance approved): the title changed to "AI Practitioner & Reentry Technologist".
        const title = page.getByText("AI Practitioner & Reentry Technologist", { exact: true });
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
      test("landing: 'What Reroute isn't' is a label and three cards, static (no lift, no focus), AA", async ({ page }) => {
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

        // Static cards: not links, so no tab stop, no lift, no glow, no movement on hover (only clickable things lift).
        // Changed Dec 9 (Lance: HQ asked for lift by mistake): was "lift and glow on hover and keyboard focus".
        for (const c of await cards.all()) await expect(c).not.toHaveAttribute("tabindex", /.*/);
        const rest = await cards.nth(1).evaluate((e) => ({ t: getComputedStyle(e).transform, s: getComputedStyle(e).boxShadow }));
        if (size.width >= 768) {
          await cards.nth(1).hover();
          await page.waitForTimeout(300);
          expect(await cards.nth(1).evaluate((e) => ({ t: getComputedStyle(e).transform, s: getComputedStyle(e).boxShadow }))).toEqual(rest);
          expect(rest.t).toBe("none");
        }
        // Tab never stops on a card.
        await page.locator("body").focus();
        for (let i = 0; i < 60; i++) {
          await page.keyboard.press("Tab");
          expect(await page.evaluate(() => !!document.activeElement?.closest('ul[aria-label="What Reroute isn\'t"]'))).toBe(false);
        }
        expect(await noSideScroll(page)).toBe(true);
      });

      if (!WITH_VIDEO) {
        test("empty story ID: no spot, no section, no links anywhere", async ({ page }) => {
          await open(page, "/", theme);
          await expect(page.locator("#story")).toHaveCount(0);
          await expect(page.getByText("Watch the 2-minute story")).toHaveCount(0);
          await expect(page.getByRole("link", { name: "Story", exact: true })).toHaveCount(0);
          await expect(page.getByRole("button", { name: /Play/ })).toHaveCount(0);
          await open(page, "/about", theme);
          await expect(page.locator("iframe")).toHaveCount(0);
          await expect(page.getByRole("link", { name: /Watch the/ })).toHaveCount(0);
        });
      } else {
        // Changed Dec 13, 2026 (a-video-embed, Lance): the player moved from About to right below the landing hero
        // ("Watch the 2-minute story", poster, "Sample data — fictional programs" note); About links to /#story.
        // Changed Dec 14, 2026 (b-poster): the poster is a still from the video, not the share image. Reason: "Lance picked a still from the video, Dec 14."
        test("story: spot below the hero, links, no YouTube or Google request before Play, nocookie embed with captions after", async ({ page }) => {
          const hits: string[] = [];
          await page.route(GOOGLE_VIDEO, (route) => {
            hits.push(route.request().url());
            return route.abort();
          });
          const title = "Reroute: See where it leads";

          // Landing: "▶ Story" in the bar (sm up only); the spot sits right below the hero.
          await open(page, "/", theme);
          const bar = page.locator("header nav").first().getByRole("link", { name: "Story", exact: true });
          if (size.width >= 640) {
            await expect(bar).toBeVisible();
            await expect(bar).toHaveAttribute("href", "/#story");
            expect(await bar.evaluate((a) => a.querySelector('[aria-hidden="true"]')?.textContent)).toBe("▶");
          } else await expect(bar).toBeHidden();
          const scenes = await page.locator("[data-scene]").evaluateAll((els) => els.map((e) => e.getAttribute("data-scene")));
          expect(scenes.slice(0, 3)).toEqual(["hero", "story", "flyers"]);
          const spot = page.locator("section#story");
          await expect(spot.getByRole("heading", { name: "Watch the 2-minute story" })).toBeVisible();
          await expect(spot.getByText("Sample data — fictional programs")).toBeVisible();
          await expect(spot.getByRole("img", { name: "A man at a Los Angeles bus stop at sunset, looking up as the bus arrives." })).toBeVisible();
          await expect(spot.locator("iframe")).toHaveCount(0);
          const play = spot.getByRole("button", { name: `Play ${title}` });
          expect((await play.boundingBox())!.height).toBeGreaterThanOrEqual(44);
          const cf = await contrastFailures(page, "section#story figcaption");
          expect(cf.fails).toEqual([]);
          expect(cf.perRoot.every((n) => n > 0)).toBe(true);

          // Keyboard: Tab reaches Play; Enter loads the video and focus moves into it.
          await play.focus();
          await page.waitForTimeout(800);
          expect(hits, "requests to YouTube/Google before Play").toEqual([]);
          await page.keyboard.press("Enter");
          const frame = spot.locator("iframe");
          await expect(frame).toHaveAttribute("title", title);
          expect(await frame.evaluate((f) => document.activeElement === f)).toBe(true);
          const src = new URL((await frame.getAttribute("src"))!);
          expect(src.origin).toBe("https://www.youtube-nocookie.com");
          expect(src.searchParams.get("cc_load_policy")).toBe("1");
          expect(src.searchParams.get("cc_lang_pref")).toBe("en");
          expect(src.searchParams.get("autoplay")).toBe("1");
          expect(src.searchParams.get("rel")).toBe("0");
          expect(await noSideScroll(page)).toBe(true);

          // App shell: sidebar (md up) has "Watch the story" between What's next and Meet the creator.
          await open(page, "/programs", theme);
          if (size.width >= 768) {
            const labels = await page.getByRole("complementary", { name: "Sidebar" }).getByRole("link").allInnerTexts();
            const i = labels.findIndex((l) => l.includes("What's next"));
            expect(labels[i + 1]).toContain("Watch the story");
            expect(labels[i + 2]).toContain("Meet the creator");
            const link = page.getByRole("complementary", { name: "Sidebar" }).getByRole("link", { name: "Watch the story", exact: true });
            await expect(link).toHaveAttribute("href", "/#story");
          }

          // About: a link to the landing spot, no player of its own.
          await open(page, "/about", theme);
          await expect(page.getByRole("link", { name: "Watch the 2-minute story" })).toHaveAttribute("href", "/#story");
          await expect(page.getByRole("button", { name: /Play/ })).toHaveCount(0);
          await expect(page.locator("iframe")).toHaveCount(0);
        });
      }
    });
  }
}

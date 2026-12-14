import { expect, test, type Page } from "@playwright/test";

// U43 app frame (Lance, Dec 8). Read only: no Ari call, no database writes.
// The Sample data label lives in the app header on every app page; the nav gets a divider, then What's next and Meet the creator.
const LABEL = "Sample data, not real opportunities.";
const PAGES = ["/programs", "/compare", "/ari", "/stack", "/routes", "/about", "/about/creator", "/whats-next", "/sign-in", "/navigator", "/no-such-page"];
const label = (page: Page) => page.getByText(LABEL, { exact: true }).filter({ visible: true });

// The layout serves a copy of the frame as a Suspense fallback (pending marker: <template id="B:n"> right before it); the
// real shell replaces it later (streamed in, or client-rendered on /sign-in). Measure only after the swap and the fonts,
// or a locator can hold the detached fallback: null box, computed weight "" (0). See docs/logs/u43-flake.md.
async function shellReady(page: Page) {
  await page.waitForFunction(() => {
    const frame = document.querySelector("header")?.parentElement;
    return !!frame && !frame.previousElementSibling?.matches('template[id^="B:"]');
  }, undefined, { timeout: 15_000 });
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
}

async function openMore(page: Page) {
  await expect(async () => {
    await page.getByRole("navigation", { name: "Main" }).getByRole("button", { name: "More" }).click();
    await expect(page.getByRole("dialog", { name: "More" })).toBeVisible({ timeout: 1_000 });
  }).toPass({ timeout: 15_000 });
}

test.describe("1280 px", () => {
  test.use({ viewport: { width: 1280, height: 800 } });

  test("every app page: one label, in the header, on the right beside the switch, bold, no box, nothing to dismiss", async ({ page }) => {
    for (const path of PAGES) {
      await page.goto(path);
      await shellReady(page); // Changed Dec 12 (Lance approved, u43-flake): wait for the real shell; no number changed
      await expect(label(page), path).toHaveCount(1);
      await expect(page.getByRole("banner").getByText(LABEL, { exact: true }), path).toBeVisible();
      const box = (await label(page).boundingBox())!;
      const header = (await page.getByRole("banner").boundingBox())!;
      // Changed Dec 8, 2026 (U51, Lance approved "where the label sits"): no longer centered; it sits on the right, just
      // left of the Dark/Light switch. Same strength: an exact place, checked on every page.
      const sw = (await page.getByRole("banner").getByRole("button").boundingBox())!;
      expect(box.x + box.width, path).toBeLessThanOrEqual(sw.x - 4);
      expect(sw.x - (box.x + box.width), path).toBeLessThanOrEqual(24);
      expect(box.y + box.height, path).toBeLessThanOrEqual(header.y + header.height + 1); // inside the header row
      const style = await label(page).evaluate((el) => {
        const s = getComputedStyle(el);
        return { weight: Number(s.fontWeight), border: s.borderTopWidth, radius: s.borderTopLeftRadius, bg: s.backgroundColor };
      });
      expect(style.weight, path).toBeGreaterThanOrEqual(700);
      expect(style.border, path).toBe("0px");
      expect(style.radius, path).toBe("0px");
      expect(style.bg, path).toBe("rgba(0, 0, 0, 0)");
      // Changed Dec 8, 2026 (U50, Lance approved in chat: "Narrow to dismiss buttons", same rule as appFrame.test.ts): the
      // top bar now holds the Dark/Light mode switch. Same promise: it is the only button there; nothing dismisses the label.
      await expect(page.getByRole("banner").getByRole("button"), path).toHaveCount(1);
      await expect(page.getByRole("banner").getByRole("button"), path).toHaveAccessibleName(/^(Dark mode|Light mode)$/);
      expect(header.height, path).toBe(56); // matches the sidebar's 100dvh - 3.5rem, so no 1 px page scroll
    }
  });

  test("sidebar: Ask Ari under Compare; a divider, then What's next and Meet the creator, each highlighted on its page", async ({ page }) => {
    await page.goto("/programs");
    const nav = page.getByRole("navigation", { name: "Main" });
    await expect(nav).toHaveCount(1);
    // Changed Dec 9 (Flyer Drop v2, Lance approved): "Send a flyer" right under Build my stack (the feature is on by default).
    // Changed Dec 14, 2026 (a-video-embed, Lance approved): the story video is on, so the landing and sidebar now include it. "Watch the story" sits between What's next and Meet the creator.
    await expect(nav.getByRole("link")).toHaveText(["Home", "Browse", "Compare", "Ask Ari", "Build my stack", "Send a flyer", "Sample routes", "About", "What's next", "▶Watch the story", "Meet the creator"]);
    await expect(nav.getByRole("separator")).toHaveCount(1);

    await nav.getByRole("link", { name: "Meet the creator" }).click();
    await expect(page).toHaveURL(/\/about\/creator$/);
    await expect(nav.getByRole("link", { name: "Meet the creator" })).toHaveAttribute("aria-current", "page");
    await expect(nav.getByRole("link", { name: "About", exact: true })).not.toHaveAttribute("aria-current", "page");

    await nav.getByRole("link", { name: "What's next" }).click();
    await expect(page).toHaveURL(/\/whats-next$/);
    await expect(nav.getByRole("link", { name: "What's next" })).toHaveAttribute("aria-current", "page");
    await expect(nav.locator('[aria-current="page"]')).toHaveCount(1);
  });

  for (const width of [768, 1024]) {
    test(`at ${width}: the label never overlaps the logo or Sign in`, async ({ page }) => {
      await page.setViewportSize({ width, height: 800 });
      for (const path of ["/programs", "/about/creator"]) {
        await page.goto(path);
        const l = (await label(page).boundingBox())!;
        const logo = (await page.getByRole("link", { name: "Reroute home" }).filter({ visible: true }).boundingBox())!;
        const auth = (await page.getByRole("banner").getByRole("link", { name: /Sign (in|out)/ }).boundingBox())!;
        expect(l.x, path).toBeGreaterThan(logo.x + logo.width + 8);
        expect(l.x + l.width, path).toBeLessThan(auth.x - 8);
      }
    });
  }

  test("About keeps its own links to Meet the creator and What's next", async ({ page }) => {
    await page.goto("/about");
    const main = page.locator("main").filter({ visible: true });
    await expect(main.getByRole("link", { name: "Meet the creator →" })).toHaveAttribute("href", "/about/creator");
    await expect(main.getByRole("link", { name: "What's next →" })).toHaveAttribute("href", "/whats-next");
  });
});

test.describe("390 px", () => {
  test.use({ viewport: { width: 390, height: 800 } });

  test("every app page: a slim full-width strip under the header row, bold, and no sideways scroll", async ({ page }) => {
    for (const path of PAGES) {
      await page.goto(path);
      await shellReady(page); // Changed Dec 12 (Lance approved, u43-flake): wait for the real shell; no number changed
      await expect(label(page), path).toHaveCount(1);
      const box = (await label(page).boundingBox())!;
      const logo = (await page.getByRole("link", { name: "Reroute home" }).filter({ visible: true }).boundingBox())!;
      expect(box.y, path).toBeGreaterThanOrEqual(logo.y + logo.height); // under the logo row
      expect(box.x, path).toBeLessThanOrEqual(0.5);
      expect(box.width, path).toBeGreaterThanOrEqual(389); // full width
      expect(box.height, path).toBeLessThanOrEqual(40); // slim
      expect(await label(page).evaluate((el) => Number(getComputedStyle(el).fontWeight)), path).toBeGreaterThanOrEqual(700);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), path).toBe(true);
    }
  });

  test("More: Home, Build my stack, About, a divider, What's next, Meet the creator; More is highlighted on those pages", async ({ page }) => {
    await page.goto("/programs");
    const nav = page.getByRole("navigation", { name: "Main" });
    await expect(nav).toHaveCount(1);
    await openMore(page);
    const sheet = page.getByRole("dialog", { name: "More" });
    // Changed Dec 9 (Flyer Drop v2, Lance approved): "Send a flyer" in More, under Build my stack.
    await expect(sheet.getByRole("link")).toHaveText(["Home", "Build my stack", "Send a flyer", "About", "What's next", "Meet the creator"]);
    await expect(sheet.getByRole("separator")).toHaveCount(1);

    await sheet.getByRole("link", { name: "Meet the creator" }).click();
    await expect(page).toHaveURL(/\/about\/creator$/);
    await expect(nav.getByRole("button", { name: "More" })).toHaveClass(/bg-action/);
    await openMore(page);
    await expect(sheet.getByRole("link", { name: "Meet the creator" })).toHaveAttribute("aria-current", "page");
    await expect(sheet.getByRole("link", { name: "About", exact: true })).not.toHaveAttribute("aria-current", "page");
    await sheet.getByRole("link", { name: "What's next" }).click();
    await expect(page).toHaveURL(/\/whats-next$/);
    await openMore(page);
    await expect(sheet.getByRole("link", { name: "What's next" })).toHaveAttribute("aria-current", "page");
  });
});

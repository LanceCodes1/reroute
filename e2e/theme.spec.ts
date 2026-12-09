import { expect, test, type Page } from "@playwright/test";

// U50 dark/light switch and the app's midnight frame. No Ari call, no sign-in, no database writes.
// Visible-only matches: the shell can briefly hold a hidden copy while it hydrates.
const KEY = "reroute.theme";
const MIDNIGHT = "rgb(16, 24, 32)";
const isDark = (page: Page) => page.evaluate(() => document.documentElement.classList.contains("dark"));
const toggle = (page: Page) => page.getByRole("button", { name: /^(Dark mode|Light mode)$/ }).filter({ visible: true });
async function ready(page: Page, path = "/programs") {
  await page.goto(path);
  await page.locator("h1").filter({ visible: true }).first().waitFor();
  await page.waitForTimeout(600);
}
async function switchTo(page: Page, mode: "dark" | "light") {
  await expect(async () => {
    if ((await isDark(page)) !== (mode === "dark")) await toggle(page).click();
    expect(await isDark(page)).toBe(mode === "dark");
  }).toPass({ timeout: 10_000 });
}

test("opens in light mode; the switch is a 44 px button named for what it does; the choice survives a reload", async ({ page }) => {
  await ready(page);
  expect(await isDark(page)).toBe(false);
  await expect(toggle(page)).toHaveAccessibleName("Dark mode");
  const box = (await toggle(page).boundingBox())!;
  expect(box.width).toBeGreaterThanOrEqual(44);
  expect(box.height).toBeGreaterThanOrEqual(44);
  await switchTo(page, "dark");
  await expect(toggle(page)).toHaveAccessibleName("Light mode");
  expect(await page.evaluate((k) => localStorage.getItem(k), KEY)).toBe("dark");
  await page.reload();
  expect(await isDark(page)).toBe(true);
  await switchTo(page, "light");
  await page.reload();
  expect(await isDark(page)).toBe(false);
});

test("no flash: a saved dark choice is on <html> before the page's own JavaScript runs", async ({ page }) => {
  await page.addInitScript((k) => {
    localStorage.setItem(k, "dark");
    // Record the class at the first moment the body exists, long before hydration.
    const w = window as unknown as { __early: boolean | null };
    w.__early = null;
    new MutationObserver((_, obs) => {
      if (document.body) {
        w.__early = document.documentElement.classList.contains("dark");
        obs.disconnect();
      }
    }).observe(document, { childList: true, subtree: true });
  }, KEY);
  await page.goto("/routes");
  expect(await page.evaluate(() => (window as unknown as { __early: boolean | null }).__early)).toBe(true);
});

test("storage blocked: light mode, and the switch still works for this visit", async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, "localStorage", {
      get() {
        throw new Error("blocked");
      },
    });
  });
  await ready(page);
  expect(await isDark(page)).toBe(false);
  await switchTo(page, "dark");
});

test("the landing page stays dark in light mode", async ({ page }) => {
  await page.goto("/");
  const bg = await page.locator(".landing-story").first().evaluate((e) => getComputedStyle(e).backgroundColor);
  expect(bg).toBe(MIDNIGHT);
  expect(await isDark(page)).toBe(false);
});

for (const viewport of [{ width: 390, height: 844 }, { width: 1024, height: 768 }, { width: 1280, height: 800 }]) {
  test.describe(`${viewport.width} px`, () => {
    test.use({ viewport });

    for (const mode of ["light", "dark"] as const) {
      test(`${mode}: the top bar and sidebar are midnight, the selected page amber; every page has no sideways scroll`, async ({ page }) => {
        await ready(page);
        await switchTo(page, mode);
        const header = page.locator("header").filter({ visible: true }).first();
        expect(await header.evaluate((e) => getComputedStyle(e).backgroundColor)).toBe(MIDNIGHT);
        const nav = page.getByRole("navigation", { name: "Main" }).filter({ visible: true });
        // From md up the Main nav sits in the sidebar (the aside carries the color); on phones it is the bottom bar itself.
        expect(await nav.evaluate((e) => getComputedStyle(e.closest("aside") ?? e).backgroundColor)).toBe(MIDNIGHT);
        // Every other nav item is readable on midnight (AA): its own text color against the bar's background.
        const pairs = await nav.evaluate((navEl) => {
          const bar = getComputedStyle(navEl.closest("aside") ?? navEl).backgroundColor;
          return [...navEl.querySelectorAll("a:not([aria-current]), button")]
            .filter((e) => (e as HTMLElement).offsetParent !== null)
            .map((e) => [e.textContent?.trim() ?? "", getComputedStyle(e).color, bar]);
        });
        const lum = (c: string) => {
          const [r, g, b] = c.match(/[\d.]+/g)!.slice(0, 3).map(Number).map((v) => ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
          return 0.2126 * r + 0.7152 * g + 0.0722 * b;
        };
        expect(pairs.length).toBeGreaterThan(0);
        for (const [name, fg, bg] of pairs) {
          const [a, b2] = [lum(fg), lum(bg)];
          expect((Math.max(a, b2) + 0.05) / (Math.min(a, b2) + 0.05), `${name} in the ${mode} sidebar`).toBeGreaterThanOrEqual(4.5);
        }
        const current = nav.locator('[aria-current="page"]');
        expect(await current.evaluate((e) => getComputedStyle(e).backgroundColor)).toBe("rgb(255, 191, 71)");
        // The Sample data label: bold, readable, not a button.
        const label = page.getByText("Sample data, not real opportunities.", { exact: true }).filter({ visible: true }).first();
        expect(await label.evaluate((e) => getComputedStyle(e).fontWeight)).toBe("700");
        expect(await label.evaluate((e) => e.closest("button, a"))).toBeNull();
        for (const path of ["/programs", "/stack", "/routes", "/whats-next", "/about", "/compare?ids=prog-cashout-crew,prog-night-aide,prog-peer-support", "/ari", "/navigator", "/sign-in", "/no-such-page"]) {
          await page.goto(path);
          await page.locator("h1").filter({ visible: true }).first().waitFor();
          expect(await isDark(page), path).toBe(mode === "dark");
          expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), path).toBe(true);
        }
      });
    }
  });
}

test("dark mode: the page itself turns midnight (cards Deep Slate), the chart keeps each program's own color", async ({ page }) => {
  await ready(page);
  await switchTo(page, "dark");
  expect(await page.locator("main").filter({ visible: true }).first().evaluate((e) => getComputedStyle(e).backgroundColor)).toBe(MIDNIGHT);
  await page.goto("/compare?ids=prog-cashout-crew,prog-night-aide,prog-peer-support");
  await expect(page.locator("main svg[role=group]").filter({ visible: true })).toHaveCount(1);
  // Each program keeps its own color: the dark-mode values of the same three.
  // Changed Dec 9 (Round 3, Lance approved: tests that pin the old --path-3): the third is teal-green now, not pink.
  const strokes = await page.evaluate(() => ["--path-1", "--path-2", "--path-3"].map((v) => getComputedStyle(document.documentElement).getPropertyValue(v).trim().toUpperCase()));
  expect(strokes).toEqual(["#56B4E9", "#E69F00", "#2EC4A0"]);
});

test("sign-in in dark mode keeps Clerk's own footer", async ({ page }) => {
  await ready(page);
  await switchTo(page, "dark");
  await page.goto("/sign-in");
  await expect(page.getByText(/Secured by/i).filter({ visible: true }).first()).toBeVisible({ timeout: 20_000 });
});

test.describe("hover lift on clickable cards", () => {
  test.use({ viewport: { width: 1280, height: 800 } });

  for (const mode of ["light", "dark"] as const) {
    test(`${mode}: a program card rises with the amber glow on hover and on keyboard focus; the page title doesn't move`, async ({ page }) => {
      await ready(page);
      await switchTo(page, mode);
      const card = page.locator("article").filter({ visible: true }).first();
      await card.hover();
      await page.waitForTimeout(250);
      expect(await card.evaluate((e) => getComputedStyle(e).transform)).toMatch(/matrix\(1, 0, 0, 1, 0, -2\)/);
      expect(await card.evaluate((e) => getComputedStyle(e).boxShadow)).toMatch(/255, 191, 71/);
      await page.mouse.move(0, 0);
      await card.locator("h2 a").focus();
      await page.keyboard.press("Shift+Tab");
      await page.keyboard.press("Tab");
      await page.waitForTimeout(250);
      expect(await card.evaluate((e) => getComputedStyle(e).transform)).toMatch(/matrix\(1, 0, 0, 1, 0, -2\)/);
      const title = page.locator("h1").filter({ visible: true }).first();
      await title.hover();
      expect(await title.evaluate((e) => getComputedStyle(e).transform)).toBe("none");
    });
  }
});

test("a selected program card keeps its selected ring while it lifts (hover)", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await ready(page);
  const card = page.locator("article").filter({ visible: true }).first();
  await card.getByRole("checkbox").check();
  await expect(card).toHaveAttribute("data-selected", "true");
  await card.hover();
  await page.waitForTimeout(250);
  const shadow = await card.evaluate((e) => getComputedStyle(e).boxShadow);
  // The ring (focus color, 2 px spread) and the amber lift glow are both there.
  expect(shadow).toMatch(/0px 0px 0px 2px/);
  expect(shadow).toMatch(/255, 191, 71/);
});

test.describe("Reduce Motion", () => {
  test.use({ reducedMotion: "reduce", viewport: { width: 1280, height: 800 } });

  test("cards glow but never move", async ({ page }) => {
    await ready(page);
    const card = page.locator("article").filter({ visible: true }).first();
    await card.hover();
    await page.waitForTimeout(250);
    expect(await card.evaluate((e) => getComputedStyle(e).transform)).toBe("none");
  });
});

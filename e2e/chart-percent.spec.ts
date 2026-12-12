import { expect, test, type Page } from "@playwright/test";
import { contrastFailures } from "./helpers/contrast";

// Lance, Dec 10 (b-chart-percent): the Where it led figure showed "2 of 11 · about 18%" on hover, focus or tap only.
// Changed Dec 11 (Lance, b-chart-read, class dry-run feedback; logged in docs/logs/chart-read.md): the percent is on
// screen by default as "2 of 11 (18%)", a whole number, and the hover/tap tip is removed (Lance: "Remove the tip"), so
// its hover, keyboard, tap and tip-contrast tests are replaced by the checks below. Read only: no Ari, no sign-in.
const TRIO = "/compare?ids=prog-cashout-crew,prog-night-aide,prog-peer-support";
const HIDDEN_PAIR = "/compare?ids=prog-next-level-tech,prog-gold-coast-solar";
const WANT = ["2 of 11 (18%)", "6 of 7 (86%)", "7 of 8 (88%)"];
const SCREENS = [
  { width: 390, height: 844 },
  { width: 1280, height: 800 },
];

const main = (page: Page) => page.locator("main").filter({ visible: true }).filter({ has: page.locator("h1") });
const led = (page: Page) => main(page).getByRole("group", { name: "Where it led", exact: true });
const payNow = (page: Page) => main(page).getByRole("group", { name: "Pay now", exact: true });
const yearOne = (page: Page) => main(page).getByRole("group", { name: "Projected Year 1", exact: true });

async function open(page: Page, size: { width: number; height: number }, theme?: "light" | "dark", url = TRIO) {
  if (theme) await page.addInitScript((t) => window.localStorage.setItem("reroute.theme", t), theme);
  await page.setViewportSize(size);
  await page.goto(url);
  await expect(main(page).locator("svg[role=group]")).toHaveCount(1);
  await page.waitForTimeout(900); // the chart's reveal (600 ms max) has finished
}

for (const s of SCREENS) {
  test(`at ${s.width}: Where it led shows "X of Y (N%)" on screen; whole numbers; screen readers hear the words too`, async ({ page }) => {
    await open(page, s);
    const figures = led(page).locator("li .num");
    await expect(figures).toHaveText(WANT);
    for (const [i, x] of ["2 of 11", "6 of 7", "7 of 8"].entries()) {
      await expect(led(page).locator("li").nth(i)).toContainText(`${x} (`);
      await expect(led(page).locator("li").nth(i).locator(".sr-only")).toHaveText(" got a job within 90 days of leaving");
    }
    // No tip, no trigger, no "about", no decimals.
    await expect(main(page).locator("[data-percent-trigger], [data-percent-tip], [role=tooltip]")).toHaveCount(0);
    expect(await led(page).innerText()).not.toMatch(/about|\d\.\d+%/);
    // Neutral color: the figure is the plain text color in every row (no green or red).
    const colors = await figures.evaluateAll((els) => els.map((e) => getComputedStyle(e).color));
    expect(new Set(colors).size).toBe(1);
    // The percent is only in Where it led.
    for (const box of [payNow(page), yearOne(page)]) expect(await box.innerText()).not.toMatch(/%/);
    await expect(page.getByText(/Sample data/).filter({ visible: true }).first()).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  });
}

// With the tip gone the Where it led box is a tab stop again, like Pay now and Projected Year 1 (Lance, Dec 11).
test("keyboard: Tab goes Pay now box, Where it led box, then the Projected Year 1 box", async ({ page }) => {
  await open(page, { width: 1280, height: 800 });
  for (const box of [payNow(page), led(page), yearOne(page)]) await expect(box).toHaveAttribute("tabindex", "0");
  await payNow(page).focus();
  await page.keyboard.press("Tab");
  await expect(led(page)).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(yearOne(page)).toBeFocused();
});

test("'Not enough reports yet.' has no percent", async ({ page }) => {
  await open(page, { width: 1280, height: 800 }, undefined, HIDDEN_PAIR);
  const rows = led(page).locator("li");
  await expect(rows.first()).toContainText("Not enough reports yet.");
  expect(await rows.first().innerText()).not.toMatch(/%/);
  await expect(rows.nth(1)).toContainText(/\d+ of \d+ \(\d+%\)/);
});

for (const theme of ["light", "dark"] as const) {
  for (const s of SCREENS) {
    test(`${theme} at ${s.width}: the Where it led box meets AA`, async ({ page }) => {
      await open(page, s, theme);
      const r = await contrastFailures(page, 'main [role=group][aria-labelledby="dash-1"]');
      expect(r.perRoot.length).toBeGreaterThan(0);
      expect(r.fails).toEqual([]);
    });
  }
}

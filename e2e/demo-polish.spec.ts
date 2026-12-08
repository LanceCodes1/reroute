import { expect, test, type Page } from "@playwright/test";

// U35 demo polish (layout and motion only; no Ari call, no database writes). Matches are visible-only:
// Next keeps a hidden copy of earlier pages.
const TRIO = "/compare?ids=prog-cashout-crew,prog-night-aide,prog-peer-support";

type Screen = { width: number; height: number; sidebar?: "closed" };
const name = (s: Screen) => `${s.width}×${s.height}${s.sidebar ? " (sidebar collapsed)" : ""}`;

async function openAt(page: Page, screen: Screen, url: string) {
  if (screen.sidebar) await page.addInitScript((v) => window.localStorage.setItem("reroute.sidebar", v), screen.sidebar);
  await page.setViewportSize({ width: screen.width, height: screen.height });
  await page.goto(url);
  if (screen.sidebar) await expect(page.getByRole("button", { name: "Sidebar" })).toHaveAttribute("aria-expanded", "false");
}

// Records when an attribute inside the chart's SVG changes (Motion writes style/attributes every frame while animating).
// Attributes only: the streamed HTML adding nodes is page load, not animation.
async function watchChart(page: Page) {
  await page.addInitScript(() => {
    const w = window as unknown as { __chartTimes: number[] };
    w.__chartTimes = [];
    new MutationObserver((list) => {
      if (list.some((m) => (m.target as Element).closest?.("svg[role=group]"))) w.__chartTimes.push(performance.now());
    }).observe(document, { subtree: true, attributes: true });
  });
}
const chartTimes = (page: Page) => page.evaluate(() => (window as unknown as { __chartTimes: number[] }).__chartTimes);

test("Path Builder: the whole chart reveal, every line included, finishes within 600 ms", async ({ page }) => {
  await watchChart(page);
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto(TRIO);
  await expect(page.locator("main svg[role=group]").filter({ visible: true })).toHaveCount(1);
  await page.waitForTimeout(2500); // long after any reveal could end
  const times = await chartTimes(page);
  expect(times.length, "the chart animated").toBeGreaterThan(5);
  // From the first frame of the reveal to the last change, plus one frame of slack.
  expect(times.at(-1)! - times[0], "reveal length in ms").toBeLessThanOrEqual(600 + 50);
});

test("Path Builder with Reduce Motion: instant, no animation frames", async ({ page }) => {
  await watchChart(page);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto(TRIO);
  await expect(page.locator("main svg[role=group]").filter({ visible: true })).toHaveCount(1);
  await page.waitForTimeout(1500);
  const times = await chartTimes(page);
  expect(times.length === 0 || times.at(-1)! - times[0] <= 50, `changes over ${times.length ? times.at(-1)! - times[0] : 0} ms`).toBe(true);
});

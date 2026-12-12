import { expect, test, type Page } from "@playwright/test";
import { contrastFailures } from "./helpers/contrast";

// Lance, Dec 11 (b-chart-read, class dry-run feedback): a takeaway sentence under the chart, written by code from the
// chart's numbers (never Ari), and a slim "How to read this" link that opens three steps. Read only: no Ari, no sign-in.
const TRIO = "/compare?ids=prog-cashout-crew,prog-night-aide,prog-peer-support";
const PAIR = "/compare?ids=prog-cashout-crew,prog-peer-support";
const TAKEAWAY =
  "CashOut Crew pays from Month 1, then drops at Month 3. Overnight Resident Aide pays from Month 1 and stays about flat, if hired. " +
  "Peer Support Specialist Scholarship starts at $0 and climbs at Month 7, if hired.";
const SCREENS = [
  { width: 390, height: 844 },
  { width: 1280, height: 800 },
];

const main = (page: Page) => page.locator("main").filter({ visible: true }).filter({ has: page.locator("h1") });
const chart = (page: Page) => main(page).locator("svg[role=group]");
const takeaway = (page: Page) => main(page).locator("[data-chart-takeaway]");
const howTo = (page: Page) => main(page).getByRole("button", { name: "How to read this" });
const steps = (page: Page) => page.locator("#chart-how-to");

async function open(page: Page, size: { width: number; height: number }, theme?: "light" | "dark", url = TRIO) {
  if (theme) await page.addInitScript((t) => window.localStorage.setItem("reroute.theme", t), theme);
  await page.setViewportSize(size);
  await page.goto(url);
  await expect(chart(page)).toHaveCount(1);
  await page.waitForTimeout(900); // the chart's reveal (600 ms max) has finished
}

for (const s of SCREENS) {
  test(`at ${s.width}: the takeaway sits under the chart, from the chart's numbers; no ranking or percent`, async ({ page }) => {
    await open(page, s);
    await expect(takeaway(page)).toHaveText(TAKEAWAY);
    const chartBox = (await chart(page).boundingBox())!;
    expect((await takeaway(page).boundingBox())!.y).toBeGreaterThanOrEqual(chartBox.y + chartBox.height - 1);
    expect(await takeaway(page).innerText()).not.toMatch(/best|better|worse|most|top|winner|rank|%/i);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  });

  test(`at ${s.width}: "How to read this" opens three steps; Escape and Close hide them; a 44 px tap target`, async ({ page }) => {
    await open(page, s);
    await expect(howTo(page)).toBeVisible();
    // A slim link: above the chart, small text, but a 44 px tall tap area.
    expect((await howTo(page).boundingBox())!.y).toBeLessThan((await chart(page).boundingBox())!.y);
    const hit = await howTo(page).evaluate((e) => {
      e.scrollIntoView({ block: "center" }); // clear of the sticky header and the phone's bottom nav
      const r = e.getBoundingClientRect();
      const cx = r.left + r.width / 2;
      const cy = r.top + r.height / 2;
      let up = 0;
      let down = 0;
      while (up < 40 && e.contains(document.elementFromPoint(cx, cy - up - 1))) up++;
      while (down < 40 && e.contains(document.elementFromPoint(cx, cy + down + 1))) down++;
      return up + down + 1;
    });
    expect(hit).toBeGreaterThanOrEqual(44);
    await expect(steps(page)).toBeHidden();
    await howTo(page).click();
    await expect(steps(page)).toBeVisible();
    await expect(steps(page).locator("ol > li")).toHaveCount(3);
    await expect(steps(page).getByRole("heading", { name: "How to read this chart" })).toBeVisible();
    // Review (Dec 11): screen readers hear it as a named dialog.
    await expect(page.getByRole("dialog", { name: "How to read this chart" })).toBeVisible();
    const box = (await steps(page).boundingBox())!;
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(s.width);
    await page.keyboard.press("Escape");
    await expect(steps(page)).toBeHidden();
    await howTo(page).click();
    await steps(page).getByRole("button", { name: "Close" }).click();
    await expect(steps(page)).toBeHidden();
    await expect(howTo(page)).toBeFocused(); // focus goes back to the link
  });
}

test("two programs: the takeaway has one sentence each", async ({ page }) => {
  await open(page, { width: 1280, height: 800 }, undefined, PAIR);
  await expect(takeaway(page)).toHaveText(
    "CashOut Crew pays from Month 1, then drops at Month 3. Peer Support Specialist Scholarship starts at $0 and climbs at Month 7, if hired.",
  );
});

test("keyboard: Enter on the link opens the steps, Escape closes them", async ({ page }) => {
  await open(page, { width: 1280, height: 800 });
  await howTo(page).focus();
  await page.keyboard.press("Enter");
  await expect(steps(page)).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(steps(page)).toBeHidden();
});

for (const theme of ["light", "dark"] as const) {
  for (const s of SCREENS) {
    test(`${theme} at ${s.width}: the takeaway, the link and the open steps meet AA`, async ({ page }) => {
      await open(page, s, theme);
      await howTo(page).click();
      await expect(steps(page)).toBeVisible();
      for (const sel of ["[data-chart-takeaway]", "#chart-how-to"]) {
        const r = await contrastFailures(page, sel);
        expect(r.perRoot[0], sel).toBeGreaterThan(0);
        expect(r.fails, sel).toEqual([]);
      }
    });
  }
}

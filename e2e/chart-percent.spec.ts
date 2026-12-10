import { expect, test, type Page } from "@playwright/test";
import { contrastFailures } from "./helpers/contrast";

// Lance, Dec 10 (b-chart-percent): the Where it led figure shows "2 of 11 · about 18%" on mouse hover, keyboard focus
// or a phone tap, and only then. Read only: no Ari call, no sign-in, no database writes.
const TRIO = "/compare?ids=prog-cashout-crew,prog-night-aide,prog-peer-support";
const HIDDEN_PAIR = "/compare?ids=prog-next-level-tech,prog-gold-coast-solar";
const WANT = ["2 of 11 · about 18%", "6 of 7 · about 86%", "7 of 8 · about 88%"];
const SCREENS = [
  { width: 390, height: 844 },
  { width: 1280, height: 800 },
];

const main = (page: Page) => page.locator("main").filter({ visible: true }).filter({ has: page.locator("h1") });
const led = (page: Page) => main(page).getByRole("group", { name: "Where it led", exact: true });
const triggers = (page: Page) => led(page).locator("[data-percent-trigger]");
const tip = (page: Page) => main(page).getByRole("tooltip").filter({ hasText: " · " });
const payNow = (page: Page) => main(page).getByRole("group", { name: "Pay now", exact: true });
const yearOne = (page: Page) => main(page).getByRole("group", { name: "Projected Year 1", exact: true });
// Keyboard start: the Pay now box (a tab stop); the next Tab lands on the first Where it led figure.
const focusBeforeLed = (page: Page) => payNow(page).focus();

async function open(page: Page, size: { width: number; height: number }, theme?: "light" | "dark", url = TRIO) {
  if (theme) await page.addInitScript((t) => window.localStorage.setItem("reroute.theme", t), theme);
  await page.setViewportSize(size);
  await page.goto(url);
  await expect(main(page).locator("svg[role=group]")).toHaveCount(1);
  await page.waitForTimeout(900); // the chart's reveal (600 ms max) has finished
}

async function expectOpen(page: Page, i: number) {
  const t = triggers(page).nth(i);
  await expect(tip(page)).toHaveText(WANT[i]);
  await expect(t).toHaveAttribute("aria-expanded", "true");
  const id = await t.getAttribute("aria-describedby");
  expect(id).toBeTruthy();
  await expect(tip(page)).toHaveAttribute("id", id!);
}

async function expectClosed(page: Page) {
  await expect(tip(page)).toHaveCount(0);
  for (const t of await triggers(page).all()) {
    await expect(t).toHaveAttribute("aria-expanded", "false");
    await expect(t).not.toHaveAttribute("aria-describedby", /.+/);
  }
}

test("closed by default: no percent on screen; each figure is a button named by its words; Sample data label kept", async ({ page }) => {
  await open(page, { width: 1280, height: 800 });
  await expect(triggers(page)).toHaveCount(3);
  for (const [i, x] of ["2 of 11", "6 of 7", "7 of 8"].entries()) {
    await expect(triggers(page).nth(i)).toHaveAccessibleName(`${x} got a job within 90 days of leaving`);
    await expect(triggers(page).nth(i)).toHaveAttribute("type", "button");
  }
  await expectClosed(page);
  expect(await main(page).innerText()).not.toMatch(/%|percent/i);
  await expect(page.getByText(/Sample data/).filter({ visible: true }).first()).toBeVisible();
});

test("mouse: hover shows it, moving away hides it", async ({ page }) => {
  await open(page, { width: 1280, height: 800 });
  for (let i = 0; i < 3; i++) {
    await triggers(page).nth(i).hover();
    await expectOpen(page, i);
    await main(page).locator("h1").hover();
    await expectClosed(page);
  }
});

test("keyboard: Tab onto the figure shows it, Escape hides it, Tab away hides it", async ({ page }) => {
  await open(page, { width: 1280, height: 800 });
  await focusBeforeLed(page);
  await page.keyboard.press("Tab");
  await expect(triggers(page).first()).toBeFocused();
  await expectOpen(page, 0);
  await page.keyboard.press("Escape");
  await expectClosed(page);
  await page.keyboard.press("Enter"); // Enter brings it back
  await expectOpen(page, 0);
  await page.keyboard.press("Tab");
  await expect(triggers(page).nth(1)).toBeFocused();
  await expectOpen(page, 1);
  await expect(tip(page)).toHaveCount(1); // only one open at a time
});

// Review fixes (Dec 10): hoverable tip, Enter keeps it, screen-reader announcement, one tip at a time.
test("mouse: moving from the figure onto the tip keeps it open (WCAG 1.4.13)", async ({ page }) => {
  await open(page, { width: 1280, height: 800 });
  const t = (await triggers(page).first().boundingBox())!;
  await page.mouse.move(t.x + t.width / 2, t.y + t.height / 2);
  await expectOpen(page, 0);
  const tb = (await tip(page).boundingBox())!;
  await page.mouse.move(tb.x + tb.width / 2, tb.y + tb.height / 2, { steps: 8 });
  await expectOpen(page, 0);
});

test("keyboard: Enter on an open tip keeps it open; the status line announces it and is empty when closed", async ({ page }) => {
  await open(page, { width: 1280, height: 800 });
  const status = led(page).getByRole("status").first();
  await expect(status).toHaveText("");
  await focusBeforeLed(page);
  await page.keyboard.press("Tab");
  await expectOpen(page, 0);
  await page.keyboard.press("Enter");
  await expectOpen(page, 0);
  await expect(status).toHaveText(WANT[0]);
  await page.keyboard.press("Escape");
  await expect(status).toHaveText("");
});

test("one tip at a time: a keyboard-opened tip closes when the mouse opens another", async ({ page }) => {
  await open(page, { width: 1280, height: 800 });
  await focusBeforeLed(page);
  await page.keyboard.press("Tab");
  await expectOpen(page, 0);
  await triggers(page).nth(2).hover();
  await expect(main(page).getByRole("tooltip")).toHaveCount(1);
  await expect(tip(page)).toHaveText(WANT[2]);
});

// Lance, Dec 10 (PR #88 decision 1): the Where it led box is not a tab stop itself; keyboard users land on each figure.
test("keyboard: the Where it led box is not a tab stop; Tab goes Pay now box, the three figures, then the Projected Year 1 box", async ({ page }) => {
  await open(page, { width: 1280, height: 800 });
  await expect(led(page)).not.toHaveAttribute("tabindex", /.*/);
  await expect(payNow(page)).toHaveAttribute("tabindex", "0");
  await expect(yearOne(page)).toHaveAttribute("tabindex", "0");
  await payNow(page).focus();
  for (let i = 0; i < 3; i++) {
    await page.keyboard.press("Tab");
    await expect(triggers(page).nth(i)).toBeFocused();
  }
  await page.keyboard.press("Tab");
  await expect(yearOne(page)).toBeFocused();
  await page.keyboard.press("Shift+Tab");
  await expect(triggers(page).nth(2)).toBeFocused();
  await page.keyboard.press("Shift+Tab");
  await expect(triggers(page).nth(1)).toBeFocused();
});

test.describe("phone", () => {
  test.use({ hasTouch: true, isMobile: true });

  test("tap shows it, a second tap hides it, a tap outside hides it", async ({ page }) => {
    await open(page, { width: 390, height: 844 });
    await triggers(page).first().tap();
    await expectOpen(page, 0);
    await triggers(page).first().tap();
    await expectClosed(page);
    await triggers(page).nth(2).tap();
    await expectOpen(page, 2);
    await main(page).locator("h1").tap();
    await expectClosed(page);
    // The tip stays inside the screen.
    await triggers(page).first().tap();
    const box = (await tip(page).boundingBox())!;
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(390);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  });
});

test("'Not enough reports yet.' has no percent and no trigger", async ({ page }) => {
  await open(page, { width: 1280, height: 800 }, undefined, HIDDEN_PAIR);
  const rows = led(page).locator("li");
  await expect(rows.first()).toContainText("Not enough reports yet.");
  await expect(rows.first().locator("[data-percent-trigger]")).toHaveCount(0);
  await expect(rows.nth(1).locator("[data-percent-trigger]")).toHaveCount(1);
});

for (const theme of ["light", "dark"] as const) {
  for (const s of SCREENS) {
    test(`${theme} at ${s.width}: the open tip meets AA and uses the popover colors`, async ({ page }) => {
      await open(page, s, theme);
      await focusBeforeLed(page);
      await page.keyboard.press("Tab");
      await expectOpen(page, 0);
      const r = await contrastFailures(page, "[data-percent-tip]");
      expect(r.perRoot).toHaveLength(1);
      expect(r.perRoot[0]).toBeGreaterThan(0);
      expect(r.fails).toEqual([]);
      const colors = await tip(page).evaluate((e) => {
        const probe = document.createElement("span");
        probe.className = "bg-popover text-popover-foreground";
        document.body.appendChild(probe);
        const want = getComputedStyle(probe);
        const got = getComputedStyle(e);
        const out = { bg: [got.backgroundColor, want.backgroundColor], fg: [got.color, want.color] };
        probe.remove();
        return out;
      });
      expect(colors.bg[0]).toBe(colors.bg[1]);
      expect(colors.fg[0]).toBe(colors.fg[1]);
    });
  }
}

import { expect, test, type Page } from "@playwright/test";

// Page guide (Round 2): "Show me how" near the title on five pages. Closed until asked; Got it or Esc closes it and puts
// focus back on the button; it never covers the title or blocks the page. No sign-in, no Ari call, no database writes.
const PAGES: [path: string, title: string][] = [
  ["/programs", "Programs"],
  ["/compare?ids=prog-cashout-crew,prog-night-aide,prog-peer-support", "Compare programs"],
  ["/ari", "Ask Ari"],
  ["/stack", "Build my stack"],
  ["/routes", "Routes"],
];
const guideButton = (page: Page) => page.getByRole("button", { name: "Show me how" });
const panel = (page: Page) => page.getByRole("dialog", { name: /How this page works/ });

async function open(page: Page, path: string, title: string) {
  await page.goto(path);
  await page.getByRole("heading", { level: 1, name: title }).waitFor();
  await expect(guideButton(page)).toBeVisible();
  await page.waitForTimeout(400); // hydrated
}

for (const width of [390, 1280]) {
  test.describe(`page guide at ${width}`, () => {
    test.use({ viewport: { width, height: 900 } });

    for (const [path, title] of PAGES) {
      test(`${title}: near the title, closed until asked, 2-3 steps, Got it and Esc close it`, async ({ page }) => {
        await open(page, path, title);
        const button = guideButton(page);
        await expect(button).toHaveAttribute("aria-expanded", "false");
        await expect(panel(page)).toHaveCount(0);

        // Near the title and never on top of it.
        const h1 = (await page.getByRole("heading", { level: 1, name: title }).boundingBox())!;
        const b = (await button.boundingBox())!;
        expect(b.height).toBeGreaterThanOrEqual(44);
        expect(Math.abs(b.y + b.height / 2 - (h1.y + h1.height / 2)), "within one row of the title").toBeLessThanOrEqual(64);
        const overlaps = b.x < h1.x + h1.width && b.x + b.width > h1.x && b.y < h1.y + h1.height && b.y + b.height > h1.y;
        if (overlaps) {
          // A centered or long title spans the row; then the words of the title itself must stay clear of the button.
          const words = await page.getByRole("heading", { level: 1, name: title }).evaluate((e) => {
            const r = document.createRange();
            r.selectNodeContents(e);
            return [...r.getClientRects()].map((q) => ({ x: q.x, y: q.y, w: q.width, h: q.height }));
          });
          for (const q of words) expect(b.x >= q.x + q.w || b.x + b.width <= q.x || b.y >= q.y + q.h || b.y + b.height <= q.y).toBe(true);
        }

        await button.click();
        await expect(button).toHaveAttribute("aria-expanded", "true");
        await expect(panel(page)).toBeVisible();
        const steps = panel(page).getByRole("listitem");
        expect(await steps.count()).toBeGreaterThanOrEqual(2);
        expect(await steps.count()).toBeLessThanOrEqual(3);
        // Never sideways scroll.
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);

        await panel(page).getByRole("button", { name: "Got it" }).click();
        await expect(panel(page)).toHaveCount(0);
        await expect(button).toBeFocused();

        await page.keyboard.press("Enter");
        await expect(panel(page)).toBeVisible();
        await page.keyboard.press("Escape");
        await expect(panel(page)).toHaveCount(0);
        await expect(button).toBeFocused();
      });
    }
  });
}

test.describe("page guide behavior", () => {
  test.use({ viewport: { width: 1280, height: 900 } });

  test("keyboard: Tab reaches the button, opening moves focus into the steps, and Got it is reachable", async ({ page }) => {
    await open(page, "/routes", "Routes");
    await guideButton(page).focus();
    await page.keyboard.press("Space");
    await expect(panel(page)).toBeVisible();
    await expect(panel(page)).toBeFocused();
    await page.keyboard.press("Tab");
    await expect(panel(page).getByRole("button", { name: "Got it" })).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(panel(page)).toHaveCount(0);
  });

  test("never blocks the page: with the steps open, the page's own buttons still work", async ({ page }) => {
    await open(page, "/routes", "Routes");
    await guideButton(page).click();
    await expect(panel(page)).toBeVisible();
    await page.getByRole("tab", { name: "Combined pathway" }).click();
    await expect(page.getByRole("tab", { name: "Combined pathway" })).toHaveAttribute("aria-selected", "true");
  });

  test("names the real buttons on Browse", async ({ page }) => {
    await open(page, "/programs", "Programs");
    await guideButton(page).click();
    await expect(panel(page)).toContainText("Compare →");
    await expect(panel(page)).toContainText("Compare");
  });

  test("moving to another page closes it", async ({ page }) => {
    await open(page, "/routes", "Routes");
    await guideButton(page).click();
    await expect(panel(page)).toBeVisible();
    await page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Build my stack" }).click();
    await page.getByRole("heading", { level: 1, name: "Build my stack" }).waitFor();
    await expect(panel(page)).toHaveCount(0);
    await expect(guideButton(page)).toHaveAttribute("aria-expanded", "false");
  });

  test("Compare with nothing picked: the steps point to Choose programs, not the missing buttons", async ({ page }) => {
    await open(page, "/compare", "Compare programs");
    await guideButton(page).click();
    await expect(panel(page)).toContainText("Choose programs");
    await expect(panel(page)).not.toContainText("Ask Ari about these");
  });

  test("Esc in the page (outside the steps) closes them without moving focus", async ({ page }) => {
    await open(page, "/stack", "Build my stack");
    await guideButton(page).click();
    await expect(panel(page)).toBeVisible();
    const select = page.locator("#stack-a-program");
    await select.focus();
    await page.keyboard.press("Escape");
    await expect(panel(page)).toHaveCount(0);
    await expect(select).toBeFocused();
  });

  test("the guide sits in a labelled Page help region", async ({ page }) => {
    await open(page, "/routes", "Routes");
    await expect(page.getByRole("region", { name: "Page help" }).getByRole("button", { name: "Show me how" })).toBeVisible();
    await expect(guideButton(page)).toHaveAttribute("aria-haspopup", "dialog");
  });

  test("no guide on pages without one", async ({ page }) => {
    for (const path of ["/about", "/programs/prog-cashout-crew"]) {
      await page.goto(path);
      await page.locator("h1").filter({ visible: true }).first().waitFor();
      await expect(guideButton(page)).toHaveCount(0);
    }
  });
});

test.describe("page guide under Reduce Motion", () => {
  test.use({ reducedMotion: "reduce", viewport: { width: 390, height: 900 } });

  test("the steps appear with no animation", async ({ page }) => {
    await open(page, "/stack", "Build my stack");
    await guideButton(page).click();
    const names = await panel(page).evaluate((e) => getComputedStyle(e).animationName);
    expect(names).toBe("none");
  });
});

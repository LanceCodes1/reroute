import { expect, test, type Page } from "@playwright/test";

// U47 turning points on Routes. No Ari, no database. Visible-only matches (the shell can hold a hidden copy while hydrating).
const ROADS = [
  { tab: "Short-term income", cards: [["Got stuck", 3], ["Pivoted", 4], ["What came next", 7]] },
  { tab: "Steady training", cards: [["Money was tight", 1], ["Kept going", 5], ["What came next", 7]] },
  { tab: "Combined pathway", cards: [["Needed cash now", 1], ["Pivoted", 2], ["What came next", 8]] },
] as const;

const panel = (page: Page) => page.getByRole("tabpanel").filter({ visible: true });
const region = (page: Page) => panel(page).getByRole("region", { name: "Turning points" });
const cards = (page: Page) => region(page).locator("details");
async function ready(page: Page) {
  await page.goto("/routes");
  await page.locator("h1").filter({ visible: true }).first().waitFor();
  await page.waitForTimeout(600);
}
async function openTab(page: Page, name: string) {
  const tab = page.getByRole("tab", { name }).filter({ visible: true });
  await expect(async () => {
    await tab.click();
    await expect(tab).toHaveAttribute("aria-selected", "true", { timeout: 500 });
  }).toPass();
}

for (const viewport of [{ width: 390, height: 844 }, { width: 1280, height: 800 }]) {
  test.describe(`${viewport.width} px`, () => {
    test.use({ viewport });

    test("each road: three cards with its labels and months, the first open, the pins on the same months", async ({ page }) => {
      await ready(page);
      for (const road of ROADS) {
        await openTab(page, road.tab);
        await expect(cards(page)).toHaveCount(3);
        for (const [i, [label, month]] of road.cards.entries()) {
          const summary = cards(page).nth(i).locator("summary");
          await expect(summary).toContainText(label);
          await expect(summary).toContainText(`Month ${month}`);
          expect((await summary.boundingBox())!.height).toBeGreaterThanOrEqual(48);
        }
        await expect(cards(page).nth(0)).toHaveAttribute("open", "");
        await expect(cards(page).nth(1)).not.toHaveAttribute("open", "");
        const pins = await panel(page).locator("[data-pin-month]").evaluateAll((els) => els.map((e) => Number(e.getAttribute("data-pin-month"))));
        expect(pins).toEqual(road.cards.map(([, m]) => m));
      }
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    });

    test("a tap opens a card: that month's amount and its note, word for word", async ({ page }) => {
      await ready(page);
      const pivoted = cards(page).nth(1);
      await pivoted.locator("summary").click();
      await expect(pivoted).toHaveAttribute("open", "");
      await expect(pivoted).toContainText("$3,200 that month.");
      await expect(pivoted).toContainText("Best money yet, but the hours wear him down.");
      await expect(region(page)).toContainText("He ends the year with no steady job yet.");
    });

    test("by keyboard: Enter opens and closes a card, with a visible focus ring", async ({ page }) => {
      await ready(page);
      const third = cards(page).nth(2);
      const summary = third.locator("summary");
      await summary.focus();
      expect(await summary.evaluate((e) => getComputedStyle(e).outlineStyle)).toBe("solid");
      await page.keyboard.press("Enter");
      await expect(third).toHaveAttribute("open", "");
      await expect(third).toContainText("Burned out. Stopped going.");
      await page.keyboard.press("Enter");
      await expect(third).not.toHaveAttribute("open", "");
    });
  });
}

test.describe("Reduce Motion", () => {
  test.use({ reducedMotion: "reduce", viewport: { width: 390, height: 844 } });

  test("cards open at once, nothing slides", async ({ page }) => {
    await ready(page);
    const second = cards(page).nth(1);
    await second.locator("summary").click();
    await expect(second).toHaveAttribute("open", "");
    const moving = await region(page).evaluate((r) => r.getAnimations({ subtree: true }).length);
    expect(moving).toBe(0);
  });
});

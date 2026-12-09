import { expect, test, type Page } from "@playwright/test";

// U46 real stacking on Build my stack, and "Stack these" on Compare. No Ari call, no database writes (the stack saves in
// this browser only). Visible-only matches: the shell can briefly hold a hidden copy of a page while it hydrates.
const CASH = "prog-cashout-crew";
const PEER = "prog-peer-support";
const NIGHT = "prog-night-aide";
const TRIO = `/compare?ids=${CASH},${NIGHT},${PEER}`;
const KEY = "reroute.stack.v1";

const v = (page: Page, text: string | RegExp) => page.getByText(text).filter({ visible: true });
const first = (page: Page) => page.getByRole("group", { name: "First program" }).filter({ visible: true });
const second = (page: Page) => page.getByRole("group", { name: "Second program", exact: true }).filter({ visible: true }); // U49: the label was "Second program (takes over)" (Lance approved)
const result = (page: Page) => page.locator("article[aria-labelledby=stack-result]").filter({ visible: true });
async function hydrated(page: Page) {
  await page.locator("h1").filter({ visible: true }).first().waitFor();
  await page.waitForTimeout(600);
}
const saved = (page: Page) => page.evaluate((k) => window.localStorage.getItem(k), KEY);

for (const viewport of [{ width: 390, height: 844 }, { width: 1280, height: 800 }]) {
  test.describe(`${viewport.width} px`, () => {
    test.use({ viewport });

    test("Try an example: CashOut Crew from Month 1 plus Peer Support from Month 2, with plain words about the overlap and the $0 stretch", async ({ page }) => {
      await page.goto("/stack");
      await hydrated(page);
      await expect(v(page, "Example: the check now, plus training that can lead to a job. It's your call.")).toBeVisible();
      await page.getByRole("button", { name: "Try an example" }).filter({ visible: true }).click();
      await expect(first(page).getByLabel("Program")).toHaveValue(CASH);
      await expect(first(page).getByLabel(/Start month/)).toHaveValue("1");
      await expect(second(page).getByLabel("Program")).toHaveValue(PEER);
      await expect(second(page).getByLabel(/Start month/)).toHaveValue("2");
      const r = result(page);
      for (const line of [
        "Peer Support Specialist Scholarship starts in Month 2, while CashOut Crew is still running.",
        "CashOut Crew ends in Month 2.",
        "Peer Support Specialist Scholarship ends in Month 7.",
        "Month 2: both programs at once. Check that the schedules fit.",
        "Months 3–7: $0 while you train. Plan for this stretch.",
        "After training, the amounts are a projection based on what people reported: who got a job and what it paid. It isn't a paycheck.",
      ]) {
        await expect(r.getByText(line, { exact: true })).toBeVisible();
      }
      await expect(r.getByText(/^Together, about \d+ hours a week\.$/)).toBeVisible();
      // Who pays: both programs named in the overlap month, in words.
      await expect(r.locator("[data-payer-band]")).toContainText("Month 2: CashOut Crew + Peer Support Specialist Scholarship");
      await expect(r).not.toContainText("takes over");
      await expect(r).not.toContainText(/\b(best|smart|winner|guaranteed)\b/i);
      // The table names both in the overlap month.
      await r.getByText("See it month by month").click();
      await expect(r.locator("tbody tr").nth(1)).toContainText("CashOut Crew + Peer Support Specialist Scholarship");
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    });

    test("from Compare: Stack these opens Build my stack with those programs, without overwriting a saved stack until a change", async ({ page }) => {
      // A stack saved earlier on this device.
      await page.goto("/stack");
      await page.evaluate((k) => window.localStorage.setItem(k, JSON.stringify({ a: { programId: "prog-gold-coast-solar", startMonth: 1 }, b: { programId: "prog-chw-fellowship", startMonth: 4 } })), KEY);
      const before = await saved(page);

      await page.goto(`/stack?ids=${CASH},${PEER}`);
      await hydrated(page);
      await expect(first(page).getByLabel("Program")).toHaveValue(CASH);
      await expect(first(page).getByLabel(/Start month/)).toHaveValue("1");
      await expect(second(page).getByLabel("Program")).toHaveValue(PEER);
      await expect(second(page).getByLabel(/Start month/)).toHaveValue("3"); // the month after CashOut Crew ends (Month 2)
      expect(await saved(page)).toBe(before);
      // Swap: Peer Support first from Month 1; CashOut Crew the month after it ends (Month 7).
      await page.getByRole("button", { name: "Swap" }).filter({ visible: true }).click();
      await expect(first(page).getByLabel("Program")).toHaveValue(PEER);
      await expect(second(page).getByLabel("Program")).toHaveValue(CASH);
      await expect(second(page).getByLabel(/Start month/)).toHaveValue("7");
      expect(await saved(page)).not.toBe(before); // a change by the person saves
    });

    test("three picked: shows the three and asks to choose two; unknown and repeated ids are ignored", async ({ page }) => {
      await page.goto(`/stack?ids=${CASH},prog-not-real,${CASH},${NIGHT},${PEER}`);
      await hydrated(page);
      const chooser = page.getByRole("group", { name: "Choose two to stack" }).filter({ visible: true });
      await expect(chooser).toBeVisible();
      await expect(chooser.getByRole("checkbox")).toHaveCount(3);
      await chooser.getByRole("checkbox", { name: /Overnight Resident Aide/ }).check();
      // The second tick loads the pair and the chooser closes, so click (check() would wait to see it ticked).
      await chooser.getByRole("checkbox", { name: /CashOut Crew/ }).click();
      await expect(first(page).getByLabel("Program")).toHaveValue(CASH); // in the order they were picked on Compare
      await expect(second(page).getByLabel("Program")).toHaveValue(NIGHT);
      await expect(second(page).getByLabel(/Start month/)).toHaveValue("3");
    });

    test("Compare: Stack these is an outline button beside Ask Ari about these (Ask Ari stays the main button)", async ({ page }) => {
      await page.goto(TRIO);
      await hydrated(page);
      const stack = page.getByRole("link", { name: "Stack these" }).filter({ visible: true });
      await expect(stack).toHaveAttribute("href", `/stack?ids=${CASH},${NIGHT},${PEER}`);
      expect((await stack.boundingBox())!.height).toBeGreaterThanOrEqual(44);
      const ask = page.getByRole("link", { name: "Ask Ari about these" }).filter({ visible: true });
      await expect(ask.locator(".bg-action")).toHaveCount(1);
      await expect(stack.locator(".bg-action")).toHaveCount(0);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
      await stack.click();
      await expect(page).toHaveURL(/\/stack\?ids=/);
      await expect(page.getByRole("group", { name: "Choose two to stack" }).filter({ visible: true })).toBeVisible();
    });
  });
}

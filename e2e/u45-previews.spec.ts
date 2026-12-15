import { expect, test, type Page } from "@playwright/test";

// U45 preview pages (Lance, Dec 8). Read only: no database, sign-in or AI. Visible-only matches: the app keeps hidden
// copies of earlier pages.
const BANNER = "Preview: coming soon. This page doesn't save or send anything yet.";
// Flyer Drop v1 (Dec 9, Lance approved updating these tests): Flyer Drop is live for navigators; its page says so.
const LIVE_BANNER = "Flyer Drop is live for navigators. This page shows an example; the real one is in Admin · Navigator.";
const main = (page: Page) => page.locator("main").filter({ visible: true }).filter({ has: page.locator("h1") });
const noSideways = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);

for (const viewport of [{ width: 390, height: 844 }, { width: 1280, height: 800 }]) {
  test.describe(`${viewport.width} px`, () => {
    test.use({ viewport });

    test("Flyer Drop: live banner on top, flyer labeled Sample data, blank pay and length, a link to the real feature", async ({ page }) => {
      await page.goto("/whats-next/flyer-drop");
      const m = main(page);
      const banner = m.getByRole("note").filter({ hasText: LIVE_BANNER });
      await expect(banner).toBeVisible();
      expect((await banner.boundingBox())!.y).toBeLessThan((await m.locator("h1").boundingBox())!.y);
      await expect(m.getByText("Paste a flyer. AI drafts the listing. A navigator checks it before anyone sees it.")).toBeVisible();
      await expect(m.getByText("Sample data: a made-up flyer")).toBeVisible();
      await expect(m.getByText("Blank: the flyer doesn't say.")).toHaveCount(4); // length, pay, conditions, conditions note
      // "Draft the listing" became a link to the real feature (Admin · Navigator); "Send to a navigator" is still off.
      const tryIt = m.getByRole("link", { name: "Try it: Add from a flyer, in Admin · Navigator →" });
      await expect(tryIt).toHaveAttribute("href", "/navigator");
      expect((await tryIt.boundingBox())!.height).toBeGreaterThanOrEqual(44);
      const b = m.getByRole("button", { name: "Send to a navigator" });
      await expect(b).toBeDisabled();
      await expect(b).toHaveAccessibleDescription("Not working yet");
      await expect(m.locator("form")).toHaveCount(0);
      expect(await noSideways(page)).toBe(true);
      // the current page is What's next's child, so What's next is highlighted (sidebar) or More is (phone)
      if (viewport.width >= 768) {
        await expect(page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "What's next" })).toHaveAttribute("aria-current", "page");
      } else {
        await expect(page.getByRole("navigation", { name: "Main" }).getByRole("button", { name: "More" })).toHaveClass(/bg-action/);
      }
    });

    test("My Route: banner, one saved comparison and one saved stack; View opens the comparison; Delete is off", async ({ page }) => {
      await page.goto("/whats-next/my-route");
      const m = main(page);
      await expect(m.getByRole("note").filter({ hasText: BANNER })).toBeVisible();
      await expect(m.getByText("Save the routes you're weighing and come back to them.")).toBeVisible();
      await expect(m.getByText("Saved comparison", { exact: true })).toBeVisible();
      await expect(m.getByText("Saved stack", { exact: true })).toBeVisible();
      for (const b of await m.getByRole("button", { name: "Delete" }).all()) await expect(b).toBeDisabled();
      await expect(m.getByRole("button", { name: "Delete" })).toHaveCount(2);
      const stack = m.getByRole("listitem").filter({ hasText: "Saved stack" });
      await expect(stack.getByRole("button", { name: "View" })).toBeDisabled();
      await expect(m.getByRole("listitem").filter({ hasText: "Saved comparison" }).getByRole("button", { name: "View" })).toHaveCount(0);
      await expect(m).not.toContainText("%");
      await expect(m).not.toContainText("got a job");
      expect(await noSideways(page)).toBe(true);
      await m.getByRole("link", { name: "View" }).click();
      await expect(page).toHaveURL(/\/compare\?ids=prog-cashout-crew(,|%2C)prog-night-aide(,|%2C)prog-peer-support$/);
    });

    // a-coming-soon (Lance, Dec 14): Reroute Inside and Route sharing previews, in My Route's layout. Only their sentence.
    for (const [title, path, line] of [
      ["Reroute Inside", "/whats-next/reroute-inside", "Plan your route before release, with lessons learned from people already home."],
      ["Route sharing", "/whats-next/route-sharing", "Share your route to help the next person coming home. No names, and a navigator approves it first."],
    ] as const) {
      test(`${title}: coming-soon banner above the title, its sentence, Sample data label; only the way back is clickable`, async ({ page }) => {
        await page.goto(path);
        const m = main(page);
        const banner = m.getByRole("note").filter({ hasText: "Coming soon: a preview, not live yet" });
        await expect(banner).toBeVisible();
        expect((await banner.boundingBox())!.y).toBeLessThan((await m.locator("h1").boundingBox())!.y);
        await expect(m.getByRole("heading", { level: 1, name: title })).toBeVisible();
        await expect(m.getByText(line, { exact: true })).toBeVisible();
        await expect(page.getByText("Sample data, not real opportunities.").filter({ visible: true }).first()).toBeVisible();
        await expect(m.locator("button, form, input, textarea, select")).toHaveCount(0);
        await expect(m.getByRole("link")).toHaveCount(1);
        expect(await noSideways(page)).toBe(true);
        await m.getByRole("link", { name: "← What's next" }).click();
        await expect(page).toHaveURL(/\/whats-next$/);
      });
    }
  });
}

// Changed Dec 14, 2026 (radar sweep Dec 14, Lance approved): Flyer Drop's card now links to the live page as "Send a flyer"; My Route still links to its preview.
// Changed Dec 14, 2026 (Lance approved: coming-soon previews, Dec 14): Reroute Inside and Route sharing link to their previews too.
test("What's next: Flyer Drop links to Send a flyer; Reroute Inside, Route sharing and My Route to their previews", async ({ page }) => {
  await page.goto("/whats-next");
  const m = main(page);
  for (const title of ["Reroute Inside", "Flyer Drop", "Route sharing", "My Route"]) {
    await expect(m.getByRole("heading", { level: 3, name: title })).toBeVisible();
  }
  await m.getByRole("link", { name: "Send a flyer →" }).click();
  await expect(page).toHaveURL(/\/flyer-drop$/);
  for (const [name, url] of [
    ["See the Reroute Inside preview →", /\/whats-next\/reroute-inside$/],
    ["See the Route sharing preview →", /\/whats-next\/route-sharing$/],
    ["See the My Route preview →", /\/whats-next\/my-route$/],
  ] as const) {
    await page.goto("/whats-next");
    await main(page).getByRole("link", { name }).click();
    await expect(page).toHaveURL(url);
  }
});

import { expect, test } from "@playwright/test";

// The off switch (Lance, Dec 10). Runs only against a local build made with ARI_ORB_DISABLED=1 (also set when running this file);
// on the normal site it is skipped. With the switch on there is no orb, no panel and no greeting anywhere.
test.skip(process.env.ARI_ORB_DISABLED !== "1", "needs a build made with ARI_ORB_DISABLED=1");

for (const size of [{ width: 1280, height: 800 }, { width: 390, height: 844 }]) {
  test.describe(`${size.width}`, () => {
    test.use({ viewport: size });
    test("ARI_ORB_DISABLED=1: no orb, panel or greeting on the landing page or app pages", async ({ page }) => {
      for (const path of ["/", "/programs", "/routes", "/compare?ids=prog-cashout-crew,prog-night-aide"]) {
        await page.goto(path);
        await page.locator("h1").filter({ visible: true }).first().waitFor();
        await page.waitForTimeout(2_500);
        await expect(page.locator('button[aria-controls="ari-orb-panel"]'), path).toHaveCount(0);
        await expect(page.locator("#ari-orb-panel"), path).toHaveCount(0);
        await expect(page.getByText("Want me to walk you through it?"), path).toHaveCount(0);
      }
    });
  });
}

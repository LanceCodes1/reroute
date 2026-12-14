import { expect, test } from "@playwright/test";

// Clerk badge fix (Lance, Dec 14): the sign-in box never shows Clerk's "Development mode" badge, and its own
// "Secured by Clerk" footer stays. /sign-in is the only place sign-in shows (the header link and redirects land here).
for (const size of [{ width: 1280, height: 800 }, { width: 390, height: 844 }]) {
  for (const theme of ["light", "dark"] as const) {
    test(`${size.width} ${theme}: no Development mode badge on sign-in; Secured by Clerk stays`, async ({ page }) => {
      await page.setViewportSize(size);
      await page.addInitScript((t) => localStorage.setItem("reroute.theme", t), theme);
      for (const path of ["/sign-in", "/sign-in?redirect_url=%2Fprograms"]) {
        await page.goto(path);
        await page.locator(".cl-footer").first().waitFor({ timeout: 20_000 });
        await page.waitForTimeout(800);
        await expect(page.getByText("Development mode", { exact: true }).filter({ visible: true }), path).toHaveCount(0);
        await expect(page.getByText("Secured by", { exact: false }).filter({ visible: true }).first(), path).toBeVisible();
      }
    });
  }
}

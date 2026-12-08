import { expect, test } from "@playwright/test";

// U5: signed out on /ari (moved from /compare in U39, Lance approved), a clear invite to Ari's full take. No Ari call (signed out gets the quick summary).
// Text matches are visible-only (Next keeps a hidden copy of earlier pages).
const TRIO = "/ari?ids=prog-cashout-crew,prog-night-aide,prog-peer-support";
const LINE = "Sign in to get Ari's take: your answers explained in plain words.";
const LINK = "Sign in for Ari's full take";

test("signed out: the invite line and a primary sign-in link that returns to this comparison", async ({ page }) => {
  await page.goto(TRIO);
  await expect(page.getByText(LINE).filter({ visible: true })).toBeVisible();
  const signIn = page.getByRole("link", { name: LINK });
  await expect(signIn).toHaveCount(1);
  // The return address is this page's own URL (its commas already encoded as %2C), so encoded once more it reads %252C;
  // decoded once by the sign-in page, it is exactly this comparison.
  const href = (await signIn.getAttribute("href"))!;
  expect(href.startsWith("/sign-in?redirect_url=")).toBe(true);
  expect(new URL(href, "http://x").searchParams.get("redirect_url")).toBe(
    "/ari?ids=prog-cashout-crew%2Cprog-night-aide%2Cprog-peer-support",
  );
  // Lance's tweak (Dec 6): signed out, the invite is the only primary (amber) button; "Ask Ari" is the outline style.
  await expect(signIn).toHaveClass(/\bbg-action\b/);
  const ask = page.getByRole("button", { name: "Ask Ari" });
  await expect(ask).not.toHaveClass(/\bbg-action\b/);
  await expect(ask).toHaveClass(/\bbg-card\b/);

  await signIn.click();
  await expect(page).toHaveURL(/\/sign-in\?redirect_url=%2Fari%3Fids%3Dprog-cashout-crew/);
});

test("signed out: after the quick summary there is one sign-in link, and the invite comes back after Clear", async ({ page }) => {
  await page.goto(TRIO);
  await expect(page.getByText(LINE).filter({ visible: true })).toBeVisible();
  await page.getByRole("button", { name: "Ask Ari" }).click();
  await expect(page.getByRole("heading", { level: 3, name: "Quick summary", exact: true })).toBeVisible({ timeout: 20_000 });
  await expect(page.getByRole("link", { name: LINK })).toHaveCount(1);
  await expect(page.getByText(LINE).filter({ visible: true })).toHaveCount(0);

  await page.getByRole("button", { name: "Clear" }).click();
  await expect(page.getByText(LINE).filter({ visible: true })).toBeVisible();
  await expect(page.getByRole("link", { name: LINK })).toHaveCount(1);
});

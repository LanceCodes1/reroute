import { expect, test } from "@playwright/test";

// Demo path, signed out: landing → pick the trio, compare, ask Ari → the template "Quick summary" (no model call).
// SMOKE_REQUIRE_ARI applies to ari-signed-in.spec.ts; signed-out asks never reach Ari.
const QUICK = "Quick summary";

test("landing → browse → compare trio → Ask Ari", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("See where paid programs actually lead.");
  await page.getByRole("link", { name: "Browse programs" }).click();
  await expect(page).toHaveURL(/\/programs$/);

  for (const name of ["CashOut Crew", "Gold Coast Solar Fellowship", "Big Rig Academy"]) {
    await page.getByRole("checkbox", { name: `Compare ${name}` }).check();
  }
  await page.getByRole("link", { name: "Compare →" }).click();
  await expect(page).toHaveURL(/\/compare/);

  // The comparison is grid sections, not a <table>; check the "Where it led" row.
  const outcomes = page.locator("section").filter({ has: page.getByRole("heading", { name: "Where it led" }) });
  for (const count of ["2 of 11", "8 of 10", "6 of 7"]) {
    await expect(outcomes).toContainText(`${count} got a job`);
  }

  await page.getByRole("button", { name: "Ask Ari" }).click();
  const heading = page.getByRole("heading", { level: 3, name: QUICK, exact: true });
  await expect(heading).toBeVisible({ timeout: 20_000 });
  // The sign-in link returns to this same comparison.
  const signIn = page.getByRole("link", { name: "Sign in for Ari's full take" });
  await expect(signIn).toHaveAttribute("href", /^\/sign-in\?redirect_url=%2Fcompare%3Fids%3D/);

  await page.getByRole("button", { name: "Clear" }).click();
  await expect(heading).toHaveCount(0);
});

// Read-only: the report form opens, but nothing is submitted (a submit would add a pending row in production).
test("program page offers Share what happened", async ({ page }) => {
  await page.goto("/programs/prog-cashout-crew");
  await page.getByRole("button", { name: "Share what happened" }).click();
  await expect(page.getByText("When did you leave the program?")).toBeVisible();
  await expect(page.getByRole("button", { name: "Send report" })).toBeVisible();
});

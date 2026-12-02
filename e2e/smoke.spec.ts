import { expect, test } from "@playwright/test";

// Demo path: landing → pick the trio, compare, ask Ari. SMOKE_REQUIRE_ARI=1 means the backup answer fails the run.
const requireAri = process.env.SMOKE_REQUIRE_ARI === "1";
const ARI = "Ari's take";
const BACKUP = "Backup answer (Ari is unavailable right now)";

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
  const heading = page.getByRole("heading", { level: 3, name: new RegExp(`^(${ARI}|${escape(BACKUP)})$`) });
  await expect(heading).toBeVisible({ timeout: 20_000 });
  if (requireAri) await expect(heading, "SMOKE_REQUIRE_ARI=1 but the backup answer showed").toHaveText(ARI);

  await page.getByRole("button", { name: "Clear" }).click();
  await expect(heading).toHaveCount(0);
});

function escape(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

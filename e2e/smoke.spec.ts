import { expect, test } from "@playwright/test";

// Demo path, signed out: landing → pick the trio, compare, ask Ari → the template "Quick summary" (no model call).
// SMOKE_REQUIRE_ARI applies to ari-signed-in.spec.ts; signed-out asks never reach Ari.
const QUICK = "Quick summary";

test("landing → browse → compare trio → Ask Ari about these → Ask Ari", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("See where paid programs actually lead.");
  await page.getByRole("link", { name: "Explore programs" }).click();
  await expect(page).toHaveURL(/\/programs$/);

  for (const name of ["CashOut Crew", "Gold Coast Solar Fellowship", "Big Rig Academy"]) {
    await page.getByRole("checkbox", { name: `Compare ${name}` }).check();
  }
  await page.getByRole("link", { name: "Compare →" }).click();
  await expect(page).toHaveURL(/\/compare/);
  // Path Builder shows right away, labeled as a projection, with the same numbers in a screen-reader table.
  await expect(page.getByRole("heading", { name: "Path Builder" })).toBeVisible();
  await expect(page.getByText("Projection from sample data — not a promise", { exact: true }).filter({ visible: true })).toBeVisible();
  // The screen-reader table covers every path: stops and whether outcomes are shown (three paths in the trio).
  await expect(page.getByRole("heading", { name: /: where people stopped$/ })).toHaveCount(3);

  // The comparison is grid sections, not a <table>; check the "Where it led" row.
  // U49 (Lance approved): the detail rows are folded under "See all the details"; open it first.
  // R2 Compare (Lance approved, Dec 8): the fold is now "Program details: length, requirements, who verified", with one
  // tile per program; each program's tile carries its own "Where it led" count.
  await page.getByText("Program details: length, requirements, who verified", { exact: true }).filter({ visible: true }).click();
  const tiles = page.locator("details[data-program-details] [data-program-tile]").filter({ visible: true });
  await expect(tiles).toHaveCount(3);
  for (const [i, count] of ["2 of 11", "8 of 10", "6 of 7"].entries()) {
    await expect(tiles.nth(i).locator("dt", { hasText: "Where it led" }).locator("xpath=following-sibling::dd")).toContainText(`${count} got a job`);
  }

  // U39 (Lance approved): Ask Ari has its own page; the button carries the same three programs.
  await page.getByRole("link", { name: "Ask Ari about these" }).filter({ visible: true }).click();
  await expect(page).toHaveURL(/\/ari\?ids=prog-cashout-crew,prog-gold-coast-solar,prog-big-rig-academy$/);

  // U48 (Lance approved): signed out, the three questions are open in the quick-summary card (no dropdown).
  // Ari's three tap questions; tapping one shapes the (template) answer with summary-row wording.
  for (const q of [
    "Do you need money coming in this month?",
    "Could you go a few months earning $0 while you train?",
    "How many hours a week can you work?",
  ]) {
    await expect(page.getByRole("group", { name: q })).toBeVisible();
  }
  const needNow = page.getByRole("radio", { name: "Yes, this month" });
  await needNow.check({ force: true }); // the radio is visually hidden inside its chip label
  await expect(needNow).toBeChecked();

  await page.getByRole("button", { name: "Get my quick summary" }).click(); // U48 (Lance approved): signed-out button wording
  const heading = page.getByRole("heading", { level: 3, name: QUICK, exact: true });
  await expect(heading).toBeVisible({ timeout: 20_000 });
  await expect(page.getByText(/^You said you need money coming in this month — Most today: /).filter({ visible: true })).toBeVisible();
  // The sign-in link returns to this same Ask Ari page, with its ids. U48 (Lance approved): it is the sign-in card's button.
  const signIn = page.getByRole("link", { name: "Sign in to ask Ari" });
  await expect(signIn).toHaveAttribute("href", /^\/sign-in\?redirect_url=%2Fari%3Fids%3D/);

  await page.getByRole("button", { name: "Clear" }).click();
  await expect(heading).toHaveCount(0);
  await expect(needNow).not.toBeChecked();
});

// Read-only: the report form opens, but nothing is submitted (a submit would add a pending row in production).
test("program page offers Share what happened", async ({ page }) => {
  await page.goto("/programs/prog-cashout-crew");
  await page.getByRole("button", { name: "Share what happened" }).click();
  await expect(page.getByText("When did you leave the program?").filter({ visible: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Send report" })).toBeVisible();
});

// React 19 resets forms after an action. A result (here a validation error, so nothing is written to the
// database) must keep every answer: same render path as the "already shared in 24 hours" error.
test("share form keeps answers after an error", async ({ page }) => {
  await page.goto("/programs/prog-cashout-crew");
  await page.getByRole("button", { name: "Share what happened" }).click();

  // 1) Month + year chosen, no answer → error; month and year stay.
  await page.getByLabel("Month").filter({ visible: true }).selectOption("03");
  await page.getByLabel("Year").filter({ visible: true }).selectOption("2026");
  await page.getByRole("button", { name: "Send report" }).click();
  await expect(page.getByText("Choose Yes, No, or Not sure.").filter({ visible: true })).toBeVisible();
  await expect(page.getByLabel("Month").filter({ visible: true })).toHaveValue("03");
  await expect(page.getByLabel("Year").filter({ visible: true })).toHaveValue("2026");

  // 2) Answer chosen, year cleared → error; the answer and month stay.
  await page.getByLabel("No", { exact: true }).filter({ visible: true }).check();
  await page.getByLabel("Year").filter({ visible: true }).selectOption("");
  await page.getByRole("button", { name: "Send report" }).click();
  await expect(page.getByText("Choose the month and year you left.").filter({ visible: true })).toBeVisible();
  await expect(page.getByLabel("No", { exact: true }).filter({ visible: true })).toBeChecked();
  await expect(page.getByLabel("Month").filter({ visible: true })).toHaveValue("03");
});

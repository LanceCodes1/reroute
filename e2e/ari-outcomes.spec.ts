import { expect, test } from "@playwright/test";

// U33: code owns the count. Every Ask Ari answer shows "Where it led: X of Y got a job within 90 days of leaving"
// under each program, matching the comparison. Signed out, the answer is the quick summary (no model call).
// U39 (Lance approved): Ask Ari moved to its own page.
const DEMO = "/ari?ids=prog-cashout-crew,prog-night-aide,prog-peer-support";
const LINE = /^Where it led: (\d+ of \d+ got a job within 90 days of leaving|Not enough reports yet)$/;

test("each program in the answer shows its server-computed outcome line", async ({ page }) => {
  await page.goto(DEMO);
  await page.getByRole("button", { name: "Get my quick summary" }).click(); // U48 (Lance approved): signed out, the quick-summary button is "Get my quick summary"
  const answer = page.locator("article").filter({ has: page.getByRole("heading", { level: 3, name: "Quick summary" }) });
  await expect(answer).toBeVisible({ timeout: 20_000 });

  const lines = answer.locator("p").filter({ hasText: /^Where it led: / });
  await expect(lines).toHaveCount(3);
  for (const text of await lines.allTextContents()) expect(text).toMatch(LINE);
  await expect(answer.getByText("Where it led: 2 of 11 got a job within 90 days of leaving")).toBeVisible();
});

test("each program folds where people stopped and the effort under 'See the numbers', closed at first", async ({ page }) => {
  await page.goto(DEMO);
  await page.getByRole("button", { name: "Get my quick summary" }).click(); // U48 (Lance approved): signed out, the quick-summary button is "Get my quick summary"
  const answer = page.locator("article").filter({ has: page.getByRole("heading", { level: 3, name: "Quick summary" }) });
  await expect(answer).toBeVisible({ timeout: 20_000 });

  const folds = answer.locator("details").filter({ hasText: "See the numbers" });
  await expect(folds).toHaveCount(3);
  const first = folds.first();
  await expect(first.getByText("Where people stopped:")).toBeHidden();
  await first.getByText("See the numbers").click();
  await expect(first.getByText("Where people stopped:")).toBeVisible();
  await expect(first.getByText(/hrs\/week/)).toBeVisible();
});

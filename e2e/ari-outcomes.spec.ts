import { expect, test } from "@playwright/test";

// U33: code owns the count. Every Ask Ari answer shows "Where it led: X of Y got a job within 90 days of leaving"
// under each program, matching the comparison. Signed out, the answer is the quick summary (no model call).
const DEMO = "/compare?ids=prog-cashout-crew,prog-night-aide,prog-peer-support";
const LINE = /^Where it led: (\d+ of \d+ got a job within 90 days of leaving|Not enough reports yet)$/;

test("each program in the answer shows its server-computed outcome line", async ({ page }) => {
  await page.goto(DEMO);
  await page.getByRole("button", { name: "Ask Ari" }).click();
  const answer = page.locator("article").filter({ has: page.getByRole("heading", { level: 3, name: "Quick summary" }) });
  await expect(answer).toBeVisible({ timeout: 20_000 });

  const lines = answer.locator("p").filter({ hasText: /^Where it led: / });
  await expect(lines).toHaveCount(3);
  for (const text of await lines.allTextContents()) expect(text).toMatch(LINE);
  await expect(answer.getByText("Where it led: 2 of 11 got a job within 90 days of leaving")).toBeVisible();
});

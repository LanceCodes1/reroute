import { expect, test } from "@playwright/test";

// U33c: code owns the rules. Each program in the answer shows "Program rule: …" word for word; no rule, no line.
// Signed out, the answer is the quick summary (no model call).
// U39 (Lance approved): Ask Ari moved to its own page.
const DEMO = "/ari?ids=prog-cashout-crew,prog-night-aide,prog-peer-support";

test("each program in the answer shows its rule word for word", async ({ page }) => {
  await page.goto(DEMO);
  await page.getByRole("button", { name: "Get my quick summary" }).click(); // U48 (Lance approved): signed out, the quick-summary button is "Get my quick summary"
  const answer = page.locator("article").filter({ has: page.getByRole("heading", { level: 3, name: "Quick summary" }) });
  await expect(answer).toBeVisible({ timeout: 20_000 });

  const lines = answer.locator("p").filter({ hasText: /^Program rule: / });
  await expect(lines).toHaveText([
    "Program rule: Two missed shifts in a week ends the placement.",
    "Program rule: 5 overnight shifts a week, 10 p.m. to 6 a.m.",
    "Program rule: Intern hours must be finished before the exam.",
  ]);
});

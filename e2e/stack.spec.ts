import { expect, test } from "@playwright/test";

// U18 Build my stack: pick two programs and start months, see one line, saved on this device only.
test("build my stack: pick two, see the line, reload keeps it, Clear empties it", async ({ page }) => {
  await page.goto("/stack");
  await expect(page.getByText("Sample data, not real opportunities.")).toBeVisible();
  await expect(page.getByText("Saved on this device only.")).toBeVisible();

  const first = page.getByRole("group", { name: "First program" });
  const second = page.getByRole("group", { name: "Second program (takes over)" });
  await first.getByLabel("Program").selectOption({ label: "CashOut Crew" });
  await first.getByLabel(/Start month/).selectOption({ label: "Month 1" });
  await second.getByLabel("Program").selectOption({ label: "Overnight Resident Aide (if hired)" });
  await second.getByLabel(/Start month/).selectOption({ label: "Month 3" });

  const handOff = page.getByText("Overnight Resident Aide (if hired) takes over from Month 3.");
  await expect(handOff).toBeVisible();
  await expect(page.getByText("Projection from sample data — not a promise")).toBeVisible();
  await page.getByText("See it month by month").click();
  await expect(page.locator("tbody tr")).toHaveCount(12);

  // Saved in the browser: a reload brings the same stack back.
  await page.reload();
  await expect(handOff).toBeVisible();
  await expect(first.getByLabel("Program")).toHaveValue("prog-cashout-crew");

  await page.getByRole("button", { name: "Clear" }).click();
  await expect(page.getByText("Pick two programs to see your money line.")).toBeVisible();
  await page.reload();
  await expect(page.getByText("Pick two programs to see your money line.")).toBeVisible();
  await expect(first.getByLabel("Program")).toHaveValue("");
});

test("build my stack: the second program has to start after the first", async ({ page }) => {
  await page.goto("/stack");
  const first = page.getByRole("group", { name: "First program" });
  const second = page.getByRole("group", { name: "Second program (takes over)" });
  await first.getByLabel("Program").selectOption({ label: "CashOut Crew" });
  await first.getByLabel(/Start month/).selectOption({ label: "Month 5" });
  await second.getByLabel("Program").selectOption({ label: "Overnight Resident Aide (if hired)" });
  await second.getByLabel(/Start month/).selectOption({ label: "Month 2" });
  // Next.js also renders a route-announcer alert, so match ours by its text.
  await expect(page.getByRole("alert").filter({ hasText: "The second program has to start after the first one." })).toBeVisible();
});

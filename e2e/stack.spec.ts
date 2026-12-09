import { expect, test } from "@playwright/test";

// U18 Build my stack: pick two programs and start months, see one line, saved on this device only.
// Text matches are visible-only: Next keeps a hidden copy of the page (same fix as the N6 selectors, b67944a).
test("build my stack: pick two, see the line, reload keeps it, Clear empties it", async ({ page }) => {
  await page.goto("/stack");
  await expect(page.getByText("Sample data, not real opportunities.").filter({ visible: true })).toBeVisible();
  await expect(page.getByText("Saved on this device only.").filter({ visible: true })).toBeVisible();

  const first = page.getByRole("group", { name: "First program" });
  const second = page.getByRole("group", { name: "Second program", exact: true }); // U49: the label was "Second program (takes over)" (Lance approved)
  await first.getByLabel("Program").selectOption({ label: "CashOut Crew" });
  await first.getByLabel(/Start month/).selectOption({ label: "Month 1" });
  await second.getByLabel("Program").selectOption({ label: "Overnight Resident Aide (if hired)" });
  await second.getByLabel(/Start month/).selectOption({ label: "Month 3" });

  const handOff = page.getByText("Overnight Resident Aide (if hired) takes over from Month 3.").filter({ visible: true });
  await expect(handOff).toBeVisible();
  await expect(page.getByText("Projection from sample data — not a promise").filter({ visible: true })).toBeVisible();
  await page.getByText("See it month by month").filter({ visible: true }).click();
  await expect(page.locator("tbody tr").filter({ visible: true })).toHaveCount(12);

  // Saved in the browser: a reload brings the same stack back.
  await page.reload();
  await expect(handOff).toBeVisible();
  await expect(first.getByLabel("Program")).toHaveValue("prog-cashout-crew");

  await page.getByRole("button", { name: "Clear" }).click();
  await expect(page.getByText("Pick two programs to see your money line.").filter({ visible: true })).toBeVisible();
  await page.reload();
  await expect(page.getByText("Pick two programs to see your money line.").filter({ visible: true })).toBeVisible();
  await expect(first.getByLabel("Program")).toHaveValue("");
});

test("build my stack: the second program has to start after the first", async ({ page }) => {
  await page.goto("/stack");
  const first = page.getByRole("group", { name: "First program" });
  const second = page.getByRole("group", { name: "Second program", exact: true }); // U49: the label was "Second program (takes over)" (Lance approved)
  await first.getByLabel("Program").selectOption({ label: "CashOut Crew" });
  await first.getByLabel(/Start month/).selectOption({ label: "Month 5" });
  await second.getByLabel("Program").selectOption({ label: "Overnight Resident Aide (if hired)" });
  await second.getByLabel(/Start month/).selectOption({ label: "Month 2" });
  // Next.js also renders a route-announcer alert, so match ours by its text.
  await expect(page.getByRole("alert").filter({ hasText: "The second program has to start after the first one." })).toBeVisible();
});

// U21 (Lance, Dec 6): /stack overflowed 14 px sideways at 390 px (the fieldsets were as wide as the longest program name).
test("build my stack: no sideways page scroll on a phone, with long program names picked", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/stack");
  const first = page.getByRole("group", { name: "First program" });
  const second = page.getByRole("group", { name: "Second program", exact: true }); // U49: the label was "Second program (takes over)" (Lance approved)
  await first.getByLabel("Program").selectOption({ label: "CashOut Crew" });
  await second.getByLabel("Program").selectOption({ label: "Overnight Resident Aide (if hired)" });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});

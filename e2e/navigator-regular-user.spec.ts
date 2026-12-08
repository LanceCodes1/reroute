import { expect, test, type Page } from "@playwright/test";
import { clerk } from "@clerk/testing/playwright";
import { gotoWithClerkRetry, reloadWithClerkRetry, withClerkRetry } from "./helpers/clerkRetry";

// U38: a regular signed-in user (the smoke test user, no navigator role) opens the admin form pages directly.
// View only: nothing is submitted. Neither page may render the program form or any program's saved values.
const email = process.env.E2E_CLERK_USER_EMAIL;
const SAMPLE_PROGRAM = "prog-cashout-crew";

async function expectNoForm(page: Page) {
  await expect(page.getByText("We can't find that page.").filter({ visible: true })).toBeVisible();
  await expect(page.locator("form")).toHaveCount(0);
  await expect(page.locator('input[name="name"], input[name="orgName"], [name="payType"]')).toHaveCount(0);
  await expect(page.getByRole("button", { name: /^(Add program|Save changes)$/ })).toHaveCount(0);
}

test("regular user: add and edit program pages show no form", async ({ page }) => {
  test.skip(!email, "E2E_CLERK_USER_EMAIL not set; regular-user admin check skipped");
  test.setTimeout(120_000); // room for Clerk rate-limit waits

  // Read the sample program's public name first, so the edit page can be checked for a leak of it.
  await gotoWithClerkRetry(page, `/programs/${SAMPLE_PROGRAM}`);
  const programName = (await page.getByRole("heading", { level: 1 }).first().innerText()).trim();
  expect(programName.length).toBeGreaterThan(0);

  await withClerkRetry(() => clerk.signIn({ page, emailAddress: email! }), page);
  await reloadWithClerkRetry(page);
  // Signed in for real: the same session the server sees on /navigator gets the no-access message.
  await gotoWithClerkRetry(page, "/navigator");
  await expect(page.getByText("You don't have Admin · Navigator access.").filter({ visible: true })).toBeVisible();

  await gotoWithClerkRetry(page, "/navigator/programs/new");
  await expectNoForm(page);

  await gotoWithClerkRetry(page, `/navigator/programs/${SAMPLE_PROGRAM}/edit`);
  await expectNoForm(page);
  await expect(page.getByText(programName, { exact: true })).toHaveCount(0);
});

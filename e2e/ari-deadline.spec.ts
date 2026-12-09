import { expect, test, type Page, type Route } from "@playwright/test";

// U31c: a hung or failed Ask Ari ends in the panel, never the error page; the note and tap answers stay.
// The action's POST is intercepted in the browser, so no server change or sign-in is needed.
// U39 (Lance approved): Ask Ari moved from Compare to its own page, so these run on /ari.
const TRIO = "/ari?ids=prog-cashout-crew,prog-gold-coast-solar,prog-big-rig-academy";
const TOO_LONG = "Ari is taking too long. Your comparison is still here. Try asking again.";
const NOTE = "I need income soon.";

const isAction = (route: Route) => route.request().method() === "POST" && !!route.request().headers()["next-action"];

async function fillAndAsk(page: Page) {
  await page.getByText("Answer 3 quick questions (optional)").filter({ visible: true }).click(); // U44 (Lance approved): open the dropdown first
  await page.getByRole("radio", { name: "Yes, this month" }).check({ force: true });
  // U44 (Lance approved): the note is open already.
  await page.getByRole("textbox", { name: "Your situation (optional)" }).fill(NOTE);
  await page.getByRole("button", { name: "Ask Ari" }).click();
}

async function expectPageKept(page: Page) {
  await expect(page.getByRole("heading", { level: 1, name: "Ask Ari" })).toBeVisible();
  await expect(page.getByText("We couldn't load this comparison.").filter({ visible: true })).toHaveCount(0);
  // /ari has no error page of its own, so the root one is what a failure would show (reviewer, U39).
  await expect(page.getByText("Something went wrong on our side.").filter({ visible: true })).toHaveCount(0);
  await expect(page.getByRole("textbox", { name: "Your situation (optional)" })).toHaveValue(NOTE);
  await expect(page.getByRole("radio", { name: "Yes, this month" })).toBeChecked();
  await expect(page.getByRole("button", { name: "Ask Ari" })).toBeEnabled();
}

test("a hung Ask Ari ends at 28 s in the panel; a late answer doesn't replace the message", async ({ page }) => {
  test.setTimeout(90_000);
  let held: Route | undefined;
  await page.route(/\/ari/, (route) => (isAction(route) ? void (held = route) : route.continue()));
  await page.goto(TRIO);

  await fillAndAsk(page);
  const askedAt = Date.now();
  await expect(page.getByRole("button", { name: "Asking Ari…" })).toBeVisible();
  await expect(page.getByText(TOO_LONG).filter({ visible: true })).toBeVisible({ timeout: 35_000 });
  expect(Date.now() - askedAt).toBeGreaterThan(27_000);
  await expectPageKept(page);

  // The held request now reaches the server and answers; the panel keeps the newer state.
  await held!.continue();
  await page.waitForTimeout(4_000);
  await expect(page.getByText(TOO_LONG).filter({ visible: true })).toBeVisible();
  await expect(page.getByRole("heading", { level: 3, name: "Quick summary" })).toHaveCount(0);
});

test("a failed Ask Ari (Vercel's 504) shows the message in the panel, not the error page", async ({ page }) => {
  await page.route(/\/ari/, (route) =>
    isAction(route)
      ? route.fulfill({ status: 504, contentType: "text/plain", body: "FUNCTION_INVOCATION_TIMEOUT" })
      : route.continue(),
  );
  await page.goto(TRIO);

  await fillAndAsk(page);
  await expect(page.getByText(TOO_LONG).filter({ visible: true })).toBeVisible({ timeout: 10_000 });
  await expectPageKept(page);
});

test("a normal Ask Ari still answers in the panel, and the note and taps stay", async ({ page }) => {
  await page.goto(TRIO);
  await fillAndAsk(page);
  // Signed out, the normal answer is the quick summary (no model call).
  await expect(page.getByRole("heading", { level: 3, name: "Quick summary" })).toBeVisible({ timeout: 20_000 });
  await expect(page.getByText(TOO_LONG).filter({ visible: true })).toHaveCount(0);
  await expectPageKept(page);
});

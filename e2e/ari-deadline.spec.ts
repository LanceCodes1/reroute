import { expect, test, type Page, type Route } from "@playwright/test";
import { openAriSignedIn } from "./helpers/ariSignedIn";

// U31c: a hung or failed Ask Ari ends in the panel, never the error page; the note and tap answers stay.
// The action's POST is intercepted in the browser, so no server change or sign-in is needed.
// U39 (Lance approved): Ask Ari moved from Compare to its own page, so these run on /ari.
// U48 (Lance approved): signed out there is no note box, so the three tests below keep running signed out with the taps and
// the "Get my quick summary" button, and the note checks run signed in (the existing test user), with every ask held or
// failed in the browser so nothing reaches Ari: the last two tests.
const TRIO = "/ari?ids=prog-cashout-crew,prog-gold-coast-solar,prog-big-rig-academy";
const TOO_LONG = "Ari is taking too long. Your comparison is still here. Try asking again.";
const NOTE = "I need income soon.";
const QUICK = "Get my quick summary";
const NOTE_LABEL = "What do you want to ask Ari?";

const isAction = (route: Route) => route.request().method() === "POST" && !!route.request().headers()["next-action"];
// U48: signed in, Clerk sends its own action after sign-in; only the Ari ask (it carries the program ids) is held or failed,
// and every other action is aborted (fail closed), so no signed-in request can reach Ari.
const isAriAsk = (route: Route) => isAction(route) && (route.request().postData() ?? "").includes("prog-cashout-crew");
const otherAction = (route: Route) => (isAction(route) ? route.abort("internetdisconnected") : route.continue());

// Signed out: the taps are open in the quick-summary card.
async function fillAndAsk(page: Page) {
  await page.getByRole("radio", { name: "Yes, this month" }).check({ force: true });
  await page.getByRole("button", { name: QUICK }).click();
}

// Signed in: the note, a folded tap, then Ask Ari.
async function fillAndAskSignedIn(page: Page) {
  await page.getByText("Answer 3 quick questions (optional)").filter({ visible: true }).click();
  await page.getByRole("radio", { name: "Yes, this month" }).check({ force: true });
  await page.getByRole("textbox", { name: NOTE_LABEL }).fill(NOTE);
  await page.getByRole("button", { name: "Ask Ari", exact: true }).click();
}

async function expectPageKept(page: Page, signedIn = false) {
  await expect(page.getByRole("heading", { level: 1, name: "Ask Ari" })).toBeVisible();
  await expect(page.getByText("We couldn't load this comparison.").filter({ visible: true })).toHaveCount(0);
  // /ari has no error page of its own, so the root one is what a failure would show (reviewer, U39).
  await expect(page.getByText("Something went wrong on our side.").filter({ visible: true })).toHaveCount(0);
  if (signedIn) await expect(page.getByRole("textbox", { name: NOTE_LABEL })).toHaveValue(NOTE);
  await expect(page.getByRole("radio", { name: "Yes, this month" })).toBeChecked();
  await expect(page.getByRole("button", { name: signedIn ? "Ask Ari" : QUICK, exact: true })).toBeEnabled();
}

test("a hung Ask Ari ends at 28 s in the panel; a late answer doesn't replace the message", async ({ page }) => {
  test.setTimeout(90_000);
  let held: Route | undefined;
  await page.route(/\/ari/, (route) => (isAction(route) ? void (held = route) : route.continue()));
  await page.goto(TRIO);

  await fillAndAsk(page);
  const askedAt = Date.now();
  await expect(page.getByRole("button", { name: "Getting your summary…" })).toBeVisible();
  await expect(page.getByText(TOO_LONG).filter({ visible: true })).toBeVisible({ timeout: 35_000 });
  expect(Date.now() - askedAt).toBeGreaterThan(27_000);
  await expectPageKept(page);

  // The held request now reaches the server and answers; the panel keeps the newer state.
  await held!.continue();
  await page.waitForTimeout(4_000);
  await expect(page.getByText(TOO_LONG).filter({ visible: true })).toBeVisible();
  // exact (U48): the "No account? Get a quick summary" card heading is an h3 too; this is the answer's heading.
  await expect(page.getByRole("heading", { level: 3, name: "Quick summary", exact: true })).toHaveCount(0);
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

test("a normal Ask Ari still answers in the panel, and the taps stay", async ({ page }) => {
  await page.goto(TRIO);
  await fillAndAsk(page);
  // Signed out, the normal answer is the quick summary (no model call).
  await expect(page.getByRole("heading", { level: 3, name: "Quick summary", exact: true })).toBeVisible({ timeout: 20_000 });
  await expect(page.getByText(TOO_LONG).filter({ visible: true })).toHaveCount(0);
  await expectPageKept(page);
});

// U48: the note checks, signed in. The held ask is aborted at the end, and the failed one is answered by the browser, so
// neither reaches the server or Ari.
test("signed in: a hung Ask Ari ends at 28 s in the panel, and the note and taps stay", async ({ page }) => {
  test.setTimeout(150_000);
  let held: Route | undefined;
  await page.route(/\/ari/, (route) => (isAriAsk(route) ? void (held = route) : otherAction(route)));
  await openAriSignedIn(page, TRIO);

  await fillAndAskSignedIn(page);
  const askedAt = Date.now();
  await expect(page.getByRole("button", { name: "Asking Ari…" })).toBeVisible();
  await expect(page.getByText(TOO_LONG).filter({ visible: true })).toBeVisible({ timeout: 35_000 });
  expect(Date.now() - askedAt).toBeGreaterThan(27_000);
  await expectPageKept(page, true);
  await held!.abort("internetdisconnected");
  await page.waitForTimeout(1_000);
  await expect(page.getByText(TOO_LONG).filter({ visible: true })).toBeVisible();
});

test("signed in: a failed Ask Ari (Vercel's 504) shows the message in the panel; the note and taps stay", async ({ page }) => {
  await page.route(/\/ari/, (route) =>
    isAriAsk(route)
      ? route.fulfill({ status: 504, contentType: "text/plain", body: "FUNCTION_INVOCATION_TIMEOUT" })
      : otherAction(route),
  );
  await openAriSignedIn(page, TRIO);

  await fillAndAskSignedIn(page);
  await expect(page.getByText(TOO_LONG).filter({ visible: true })).toBeVisible({ timeout: 10_000 });
  await expectPageKept(page, true);
});

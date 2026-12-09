import { expect, test, type Page, type Route } from "@playwright/test";
import { openAriSignedIn } from "./helpers/ariSignedIn";

// U42: our own forms under real typing and a failed network. Every form POST is blocked in the browser and counted,
// so nothing reaches the server and no row is written. (Add Program needs a navigator; it's covered in Vitest.)
const PROGRAM = "/programs/prog-cashout-crew";
// U39 (Lance approved): Ask Ari moved to its own page, so the two Ari note tests open /ari with the same programs.
const TRIO = "/ari?ids=prog-cashout-crew,prog-gold-coast-solar,prog-big-rig-academy";
const OFFLINE = "Couldn't reach Reroute, so this may not have been saved. Check your connection, then press Send report again.";
const ARI_TOO_LONG = "Ari is taking too long. Your comparison is still here. Try asking again.";
const NOTE = "Jean-Luc's café shift — O'Neil said “nights” ☕🚌 Peña";

const isAction = (route: Route) => route.request().method() === "POST" && !!route.request().headers()["next-action"];

// Blocks every Server Action POST (after an optional hold, so a second click lands while the first is still out).
async function blockActions(page: Page, holdMs = 0) {
  const seen = { count: 0 };
  await page.route("**/*", async (route) => {
    if (!isAction(route)) return route.continue();
    seen.count += 1;
    if (holdMs) await new Promise((r) => setTimeout(r, holdMs));
    await route.abort("internetdisconnected");
  });
  return seen;
}

async function fillReport(page: Page) {
  await page.getByRole("button", { name: "Share what happened" }).click();
  await page.getByLabel("Month").selectOption("03");
  const year = await page.getByLabel("Year").locator("option").nth(2).getAttribute("value");
  await page.getByLabel("Year").selectOption(year!);
  await page.getByRole("radio", { name: "Yes" }).check();
  return year!;
}

async function expectReportKept(page: Page, year: string) {
  await expect(page.getByRole("alert").filter({ hasText: OFFLINE })).toBeVisible();
  await expect(page.getByLabel("Month")).toHaveValue("03");
  await expect(page.getByLabel("Year")).toHaveValue(year);
  await expect(page.getByRole("radio", { name: "Yes" })).toBeChecked();
  await expect(page.getByRole("button", { name: "Send report" })).toBeEnabled();
  await expect(page.getByText("Thanks. Your report is waiting for review.")).toHaveCount(0);
}

test("report form: a failed send says so, keeps the answers, and sends once", async ({ page }) => {
  const seen = await blockActions(page);
  await page.goto(PROGRAM);
  const year = await fillReport(page);
  await page.getByRole("button", { name: "Send report" }).click();
  await expectReportKept(page, year);
  expect(seen.count).toBe(1);
});

test("report form: a double-click sends one request", async ({ page }) => {
  const seen = await blockActions(page, 1_500);
  await page.goto(PROGRAM);
  const year = await fillReport(page);
  await page.getByRole("button", { name: "Send report" }).dblclick();
  await expect(page.getByRole("button", { name: "Sending…" })).toBeVisible();
  await expectReportKept(page, year);
  expect(seen.count).toBe(1);
});

test("report form: sending with nothing picked never shows the error page or a saved report", async ({ page }) => {
  const seen = await blockActions(page);
  await page.goto(PROGRAM);
  await page.getByRole("button", { name: "Share what happened" }).click();
  await page.getByRole("button", { name: "Send report" }).click();
  // Either the server's field messages or the offline message, but never the error page and never a saved report.
  await expect(page.getByRole("alert").first()).toBeVisible();
  await expect(page.getByText("Thanks. Your report is waiting for review.")).toHaveCount(0);
  expect(seen.count).toBeLessThanOrEqual(1);
});

// U48 (Lance approved): the note box shows only when signed in (signed out, a note never reaches Ari), so these two tests
// sign in with the existing test user. Every ask is still blocked in the browser, so nothing reaches Ari.
async function openNote(page: Page) {
  await openAriSignedIn(page, TRIO);
  return page.getByRole("textbox", { name: "What do you want to ask Ari?" });
}

test("Ari's note: real text, a failed ask, and a double-click: one request, message shown, note kept", async ({ page }) => {
  const seen = await blockActions(page, 1_500);
  const note = await openNote(page);
  seen.count = 0; // U48: count from here; Clerk sends its own (blocked) action after sign-in
  await note.fill(NOTE);
  await page.getByRole("button", { name: "Ask Ari" }).dblclick();
  await expect(page.getByText(ARI_TOO_LONG).filter({ visible: true })).toBeVisible({ timeout: 10_000 });
  await expect(note).toHaveValue(NOTE);
  expect(seen.count).toBe(1);
});

test("Ari's note: very long text stops at 300 characters; only spaces is allowed", async ({ page }) => {
  await blockActions(page);
  const note = await openNote(page);
  await note.fill("Jean-Luc's ".repeat(60));
  expect((await note.inputValue()).length).toBeLessThanOrEqual(300);
  await note.fill("     ");
  await page.getByRole("button", { name: "Ask Ari" }).click();
  await expect(page.getByText(ARI_TOO_LONG).filter({ visible: true })).toBeVisible({ timeout: 10_000 });
  await expect(note).toHaveValue("     ");
});

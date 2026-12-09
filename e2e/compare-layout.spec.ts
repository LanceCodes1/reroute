import { expect, test } from "@playwright/test";
import { openAriSignedIn } from "./helpers/ariSignedIn";

// U24 Compare facelift (layout only; no Ari call, no database writes). Text matches are visible-only (Next keeps a
// hidden copy of earlier pages).
const TRIO = "/compare?ids=prog-cashout-crew,prog-night-aide,prog-peer-support";

test("compare: selected programs as chips with a labeled Remove", async ({ page }) => {
  await page.goto(TRIO);
  for (const name of ["CashOut Crew", "Overnight Resident Aide", "Peer Support Specialist Scholarship"]) {
    await expect(page.getByRole("heading", { level: 2, name, exact: true })).toBeVisible();
    await expect(page.getByRole("link", { name: `Remove ${name}` })).toBeVisible();
  }
  await page.getByRole("link", { name: "Remove Overnight Resident Aide" }).click();
  await expect(page).toHaveURL(/ids=prog-cashout-crew,prog-peer-support$/);
  await expect(page.getByRole("link", { name: /^Remove / }).filter({ visible: true })).toHaveCount(2);
});

test("compare: summary labels, the AI-explainer label, and the note open on /ari", async ({ page }) => {
  await page.goto(TRIO);
  // U49 (Lance approved): the three summary boxes are now Pay now, Where it led and Projected Year 1 (were "Most money now",
  // "Most in year one", "Most long-term"); jobs keep "(if hired)".
  for (const label of ["Pay now", "Where it led", "Projected Year 1"]) {
    await expect(page.getByRole("heading", { level: 3, name: label, exact: true }).filter({ visible: true })).toBeVisible();
  }
  await expect(page.getByText("Overnight Resident Aide (if hired)").filter({ visible: true }).first()).toBeVisible();

  // U39 (Lance approved): the Ask Ari panel moved to its own page, with the same programs.
  // U48 (Lance approved): the note box and its privacy line show only signed in, so this half signs in (no ask is sent).
  await openAriSignedIn(page, TRIO.replace("/compare", "/ari"));
  await expect(page.getByText("Ari is an AI explainer, not a case manager.").filter({ visible: true })).toBeVisible();
  // Privacy line (Lance, Dec 6; "When you're signed in" added so it matches the code: signed out, the note isn't sent).
  await expect(
    page.getByText("When you're signed in, your note goes to Ari (made by Anthropic) to answer you. Reroute doesn't save it.").filter({ visible: true }),
  ).toBeVisible();
  const note = page.getByRole("textbox", { name: "What do you want to ask Ari?" }); // U48 (Lance approved): new label
  // U44 (Lance approved): the note is open already (it was folded before).
  await expect(note).toBeVisible();
});

test("compare: no sideways page scroll on a phone", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(TRIO);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});

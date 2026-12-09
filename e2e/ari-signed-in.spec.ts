import { expect, test } from "@playwright/test";
import { clerk } from "@clerk/testing/playwright";
import { gotoWithClerkRetry, reloadWithClerkRetry, withClerkRetry } from "./helpers/clerkRetry";

// Signed in (dedicated Clerk test user): Ask Ari gives the live answer. SMOKE_REQUIRE_ARI=1 means anything else fails.
const requireAri = process.env.SMOKE_REQUIRE_ARI === "1";
const email = process.env.E2E_CLERK_USER_EMAIL;
const ARI = "Ari's take";
const BACKUP = "Backup answer (Ari is unavailable right now)";
const QUICK = "Quick summary";
// U39 (Lance approved): Ask Ari moved to its own page; this also proves Clerk runs on /ari.
const TRIO = "/ari?ids=prog-cashout-crew,prog-gold-coast-solar,prog-big-rig-academy";

test("signed in → /ari trio → Ask Ari gives Ari's take", async ({ page }) => {
  if (!email) {
    // A required-Ari run must not pass silently without the signed-in check.
    expect(requireAri, "SMOKE_REQUIRE_ARI=1 but E2E_CLERK_USER_EMAIL is not set").toBe(false);
    test.skip(true, "E2E_CLERK_USER_EMAIL not set; signed-in smoke skipped");
  }

  test.setTimeout(120_000); // room for one Clerk rate-limit wait (up to 30 s) on top of Ari's 20 s budget
  await gotoWithClerkRetry(page, TRIO);
  await withClerkRetry(() => clerk.signIn({ page, emailAddress: email! }), page);
  await reloadWithClerkRetry(page);

  // Answer the tap questions like a real visitor; the long view comes back with a trade-off line.
  await page.getByText("Answer 3 quick questions (optional)").filter({ visible: true }).click(); // U44 (Lance approved): open the dropdown first
  await page.getByRole("radio", { name: "Yes, this month" }).check({ force: true });
  await page.getByRole("radio", { name: "About 20 to 30" }).check({ force: true });
  await page.getByRole("button", { name: "Ask Ari" }).click();
  const heading = page.getByRole("heading", { level: 3, name: new RegExp(`^(${ARI}|${escape(BACKUP)}|${QUICK})$`) });
  await expect(heading).toBeVisible({ timeout: 30_000 }); // U31: Ari has a 20 s budget for two tries

  // Quick summary while signed in means the daily limit was hit (or the session didn't reach the server).
  const overLimit = page.getByText(/You've used today's \d+ Ari answers/).filter({ visible: true });
  if (await overLimit.isVisible()) throw new Error("smoke user over today's limit");
  await expect(heading, "signed in but got the quick summary (session not seen by the server)").not.toHaveText(QUICK);
  await expect(page.getByRole("link", { name: "Sign in for Ari's full take" })).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Sign in to ask Ari" })).toHaveCount(0); // U48: the signed-out card is gone too
  if (requireAri) await expect(heading, "SMOKE_REQUIRE_ARI=1 but the backup answer showed").toHaveText(ARI);
  // U33: heading renamed from "What fits your answers" (Lance OK).
  await expect(page.getByRole("heading", { name: "What to weigh" })).toBeVisible();
});

function escape(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

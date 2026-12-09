import { expect, test, type Page } from "@playwright/test";
import { clerk } from "@clerk/testing/playwright";
import { gotoWithClerkRetry, reloadWithClerkRetry, withClerkRetry } from "./clerkRetry";

// U48 (Lance approved): signed out, /ari has no typing box (a signed-out note never reaches Ari), so tests that use the note
// sign in with the existing Clerk test user, the same way ari-signed-in does. Each such test blocks its Ari requests.
const email = process.env.E2E_CLERK_USER_EMAIL;
const requireAri = process.env.SMOKE_REQUIRE_ARI === "1";

export async function openAriSignedIn(page: Page, path: string) {
  if (!email) {
    expect(requireAri, "SMOKE_REQUIRE_ARI=1 but E2E_CLERK_USER_EMAIL is not set").toBe(false);
    test.skip(true, "E2E_CLERK_USER_EMAIL not set; signed-in Ari test skipped");
  }
  test.setTimeout(Math.max(test.info().timeout, 120_000)); // room for a Clerk rate-limit wait
  await gotoWithClerkRetry(page, path);
  await withClerkRetry(() => clerk.signIn({ page, emailAddress: email! }), page);
  await reloadWithClerkRetry(page);
  await page.locator('[data-ari-mode="signed-in"]').filter({ visible: true }).waitFor({ timeout: 20_000 });
}

// Records every panel version that ever reaches the page (server HTML included), so a test can prove the wrong one never
// flashed. Call before the first goto; a reload starts a fresh record.
export async function recordAriModes(page: Page) {
  await page.addInitScript(() => {
    const seen = new Set<string>();
    (window as unknown as { __ariModes: Set<string> }).__ariModes = seen;
    const scan = (n: Node) => {
      if (!(n instanceof Element)) return;
      const own = n.getAttribute("data-ari-mode");
      if (own) seen.add(own);
      n.querySelectorAll("[data-ari-mode]").forEach((e) => seen.add(e.getAttribute("data-ari-mode")!));
    };
    new MutationObserver((records) => {
      for (const r of records) {
        if (r.type === "attributes") scan(r.target);
        r.addedNodes.forEach(scan);
      }
    }).observe(document, { subtree: true, childList: true, attributes: true, attributeFilter: ["data-ari-mode"] });
  });
}

export const ariModesSeen = (page: Page) =>
  page.evaluate(() => [...(window as unknown as { __ariModes: Set<string> }).__ariModes].sort());

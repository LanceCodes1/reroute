import { expect, test, type Page } from "@playwright/test";
import { clerk } from "@clerk/testing/playwright";
import { gotoWithClerkRetry, reloadWithClerkRetry, withClerkRetry } from "./helpers/clerkRetry";

// U42: what we own around sign-in. Clerk's own screens are never driven here and no account is created; the signed-in
// tests use the existing smoke test user through Clerk's testing helper. Works on Development or Production keys.
const TRIO = "/compare?ids=prog-cashout-crew,prog-gold-coast-solar,prog-big-rig-academy";
const PROGRAM = "/programs/prog-cashout-crew";
const INTRO = "Sign in for live answers from Ari. You can browse and compare without an account.";
const email = process.env.E2E_CLERK_USER_EMAIL;

const signInFor = (path: string) => `/sign-in?${new URLSearchParams({ redirect_url: path })}`;
const headerSignIn = (page: Page) => page.getByRole("banner").getByRole("link", { name: "Sign in", exact: true });
const headerSignOut = (page: Page) => page.getByRole("banner").getByRole("button", { name: "Sign out" });

async function expectSignInPage(page: Page) {
  await expect(page.getByText("Sample data, not real opportunities.").filter({ visible: true }).first()).toBeVisible();
  await expect(page.getByText(INTRO).filter({ visible: true })).toBeVisible();
  await expect(page.getByText("Secured by").filter({ visible: true })).toBeVisible({ timeout: 15_000 });
}

test.describe("return addresses", () => {
  test("the header Sign in returns to the page you were on, with its ?ids", async ({ page }) => {
    await gotoWithClerkRetry(page, TRIO);
    await expect(headerSignIn(page)).toHaveAttribute("href", /^\/sign-in\?redirect_url=%2Fcompare%3Fids%3D/);
    // The page may write its commas as %2C; either way the return address names the same three programs.
    const back = new URL(new URL((await headerSignIn(page).getAttribute("href"))!, "http://x").searchParams.get("redirect_url")!, "http://x");
    expect(back.pathname).toBe("/compare");
    expect(back.searchParams.get("ids")).toBe("prog-cashout-crew,prog-gold-coast-solar,prog-big-rig-academy");

    await gotoWithClerkRetry(page, PROGRAM);
    await expect(headerSignIn(page)).toHaveAttribute("href", signInFor(PROGRAM));

    await headerSignIn(page).click();
    await expect(page).toHaveURL(signInFor(PROGRAM));
    await expectSignInPage(page);
  });

  test("after moving to another page, the link follows", async ({ page }) => {
    await gotoWithClerkRetry(page, "/programs");
    await expect(headerSignIn(page)).toHaveAttribute("href", signInFor("/programs"));
    const card = page.locator('main a[href^="/programs/prog-"]').first();
    const target = (await card.getAttribute("href"))!;
    await card.click();
    await expect(page).toHaveURL(target);
    await expect(headerSignIn(page)).toHaveAttribute("href", signInFor(target));
  });

  test("on a sign-in page with a hostile redirect_url, the link drops it and the page stays here", async ({ page, baseURL }) => {
    for (const bad of ["https://evil.example/x", "//evil.example", "/\\evil.example", "javascript:alert(1)"]) {
      await gotoWithClerkRetry(page, signInFor(bad));
      await expect(headerSignIn(page)).toHaveAttribute("href", "/sign-in");
      await expect(page.getByText(INTRO).filter({ visible: true })).toBeVisible();
      expect(new URL(page.url()).origin).toBe(new URL(baseURL!).origin);
    }
  });

  test("Admin's own Sign in returns to /navigator", async ({ page }) => {
    await gotoWithClerkRetry(page, "/navigator");
    await expect(page.getByRole("main").getByRole("link", { name: "Sign in", exact: true })).toHaveAttribute(
      "href",
      signInFor("/navigator"),
    );
  });
});

test("Back and refresh on /sign-in keep the page and the return address", async ({ page }) => {
  await gotoWithClerkRetry(page, "/programs");
  await headerSignIn(page).click();
  await expect(page).toHaveURL(signInFor("/programs"));
  await expectSignInPage(page);

  await reloadWithClerkRetry(page);
  await expect(page).toHaveURL(signInFor("/programs"));
  await expectSignInPage(page);
  await expect(headerSignIn(page)).toHaveAttribute("href", signInFor("/programs"));

  await page.goBack();
  await expect(page).toHaveURL(/\/programs$/);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
});

test.describe("390 px", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test("the sign-in page fits a phone", async ({ page }) => {
    await gotoWithClerkRetry(page, signInFor("/programs"));
    await expectSignInPage(page);
    const [scrollWidth, clientWidth] = await page.evaluate(() => [
      document.documentElement.scrollWidth,
      document.documentElement.clientWidth,
    ]);
    expect(scrollWidth).toBeLessThanOrEqual(clientWidth);
    const box = await page.getByRole("button", { name: "Continue", exact: true }).boundingBox();
    expect(box!.height).toBeGreaterThanOrEqual(48);
    expect(box!.x).toBeGreaterThanOrEqual(0);
    expect(box!.x + box!.width).toBeLessThanOrEqual(390);
  });
});

test.describe("signed in (smoke test user)", () => {
  test.skip(!email, "E2E_CLERK_USER_EMAIL not set; signed-in sign-in checks skipped");
  test.setTimeout(120_000); // room for Clerk rate-limit waits

  test("sign out, then Back: the page shows signed out", async ({ page }) => {
    await gotoWithClerkRetry(page, "/navigator");
    await withClerkRetry(() => clerk.signIn({ page, emailAddress: email! }), page);
    await reloadWithClerkRetry(page);
    await expect(page.getByText("You don't have Admin · Navigator access.").filter({ visible: true })).toBeVisible();

    await headerSignOut(page).click();
    await expect(page).toHaveURL(/\/$/);
    await page.goBack();
    await expect(page).toHaveURL(/\/navigator$/);
    await expect(headerSignIn(page)).toBeVisible({ timeout: 15_000 });
    await expect(headerSignOut(page)).toHaveCount(0);
    await reloadWithClerkRetry(page);
    await expect(page.getByText("Sign in to use Admin · Navigator tools.").filter({ visible: true })).toBeVisible();
  });

  test("two tabs share the session: sign in on one, sign out on the other", async ({ context }) => {
    const a = await context.newPage();
    const b = await context.newPage();
    await gotoWithClerkRetry(a, "/programs");
    await withClerkRetry(() => clerk.signIn({ page: a, emailAddress: email! }), a);
    await reloadWithClerkRetry(a);
    await expect(headerSignOut(a)).toBeVisible();

    await gotoWithClerkRetry(b, PROGRAM);
    await expect(headerSignOut(b)).toBeVisible({ timeout: 15_000 });

    await headerSignOut(b).click();
    await expect(b).toHaveURL(/\/$/);
    await reloadWithClerkRetry(a);
    await expect(headerSignIn(a)).toBeVisible({ timeout: 15_000 });
    await expect(headerSignIn(a)).toHaveAttribute("href", signInFor("/programs"));
  });
});

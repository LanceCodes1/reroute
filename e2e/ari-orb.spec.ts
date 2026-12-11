import { expect, test, type Page } from "@playwright/test";
import { clerk } from "@clerk/testing/playwright";
import { gotoWithClerkRetry, reloadWithClerkRetry, withClerkRetry } from "./helpers/clerkRetry";

// The Ari orb (Lance, Dec 10): a small violet button on every screen that opens the existing Ask Ari in a panel.
// 390 and 1280, light and dark. No model call except the two signed-in checks at the end (the same call the Ari smoke makes).
const SIZES = [
  { name: "390", width: 390, height: 844 },
  { name: "1280", width: 1280, height: 800 },
] as const;
const THEMES = ["light", "dark"] as const;
const PICKS_KEY = "reroute.comparePicks.v1";
const PICKED = ["prog-cashout-crew", "prog-night-aide"];
const requireAri = process.env.SMOKE_REQUIRE_ARI === "1";
const email = process.env.E2E_CLERK_USER_EMAIL;

const orb = (page: Page) => page.getByRole("button", { name: "Ask Ari", exact: true }).filter({ visible: true });
const dialog = (page: Page) => page.getByRole("dialog", { name: "Ask Ari" });
const inside = (page: Page) => page.evaluate(() => !!document.activeElement?.closest("#ari-orb-panel"));
const orbFocused = (page: Page) => page.evaluate(() => document.activeElement?.getAttribute("aria-controls") === "ari-orb-panel");

// The orb bobs, and Playwright will not click a moving target, so tests run with Reduce Motion on unless they are about motion.
async function open(page: Page, path: string, theme: (typeof THEMES)[number], picks?: string[], motion: "reduce" | "no-preference" = "reduce") {
  await page.emulateMedia({ reducedMotion: motion });
  await page.addInitScript(
    ([t, key, p]) => {
      localStorage.setItem("reroute.theme", t as string);
      if (p) sessionStorage.setItem(key as string, p as string);
    },
    [theme, PICKS_KEY, picks ? JSON.stringify(picks) : null],
  );
  await page.goto(path);
  await page.locator("h1").filter({ visible: true }).first().waitFor();
  await orb(page).first().waitFor();
}

type Box = { x: number; y: number; width: number; height: number };
const overlaps = (a: Box, b: Box) => a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

for (const size of SIZES) {
  for (const theme of THEMES) {
    test.describe(`${size.name} ${theme}`, () => {
      test.use({ viewport: { width: size.width, height: size.height } });

      test("the orb is on app pages and the landing page, bottom-right; gone on /ari, /sign-in and /navigator", async ({ page }) => {
        for (const path of ["/programs", "/routes", "/about", "/compare?ids=prog-cashout-crew,prog-night-aide", "/"]) {
          await open(page, path, theme);
          const b = (await orb(page).boundingBox())!;
          expect(b.x + b.width, `${path}: right edge`).toBeGreaterThan(size.width - 24);
          expect(b.x + b.width).toBeLessThanOrEqual(size.width - 8);
          expect(b.y, `${path}: bottom half`).toBeGreaterThan(size.height / 2);
          expect(Math.round(b.width)).toBe(56);
        }
        for (const path of ["/ari", "/sign-in", "/navigator"]) {
          await page.goto(path);
          await page.locator("h1, form, main").filter({ visible: true }).first().waitFor();
          await expect(page.locator('button[aria-controls="ari-orb-panel"]'), path).toHaveCount(0);
        }
      });

      test("open and close: the panel is the existing Ask Ari with the Sample data label; X, Escape and tapping outside close it and focus returns to the orb", async ({ page }) => {
        await open(page, "/programs", theme, PICKED);
        await expect(dialog(page)).toBeHidden();
        await orb(page).click();
        await expect(dialog(page)).toBeVisible();
        await expect(page.locator("#ari-orb-panel").getByText("Sample data, not real opportunities.")).toBeVisible();
        // The programs this tab picked, and the existing signed-out cards (quick summary and sign-in), nothing new.
        await expect(page.locator("#ari-orb-panel").getByText("The programs you picked")).toBeVisible();
        await expect(page.locator("#ari-orb-panel li").filter({ hasText: "CashOut Crew" })).toBeVisible();
        await expect(page.locator("#ari-orb-panel").getByRole("button", { name: "Get my quick summary" })).toBeVisible();
        await expect(orb(page)).toHaveAttribute("aria-expanded", "true");
        expect(await inside(page), "focus moves into the panel").toBe(true);

        // Tab stays inside the open panel (it is modal), forward and back.
        for (let i = 0; i < 14; i++) {
          await page.keyboard.press("Tab");
          expect(await inside(page), `Tab ${i + 1} left the panel`).toBe(true);
        }
        for (let i = 0; i < 6; i++) {
          await page.keyboard.press("Shift+Tab");
          expect(await inside(page), `Shift+Tab ${i + 1} left the panel`).toBe(true);
        }

        await dialog(page).getByRole("button", { name: "Close Ask Ari" }).click();
        await expect(dialog(page)).toBeHidden();
        expect(await orbFocused(page), "X: focus returns to the orb").toBe(true);

        await orb(page).click();
        await expect(dialog(page)).toBeVisible();
        await page.keyboard.press("Escape");
        await expect(dialog(page)).toBeHidden();
        expect(await orbFocused(page), "Escape: focus returns to the orb").toBe(true);

        await orb(page).click();
        await expect(dialog(page)).toBeVisible();
        await page.mouse.click(4, 4); // outside the panel
        await expect(dialog(page)).toBeHidden();
        expect(await orbFocused(page), "outside tap: focus returns to the orb").toBe(true);
      });

      test("the orb opens from the keyboard (Enter), and the quick summary works inside the panel", async ({ page }) => {
        await open(page, "/routes", theme);
        await orb(page).focus();
        await page.keyboard.press("Enter");
        await expect(dialog(page)).toBeVisible();
        await expect(page.locator("#ari-orb-panel").getByText("Example: you haven't picked programs yet.")).toBeVisible();
        await page.locator("#ari-orb-panel").getByRole("button", { name: "Get my quick summary" }).click();
        await expect(page.locator("#ari-orb-panel").getByRole("heading", { level: 3, name: "Quick summary", exact: true })).toBeVisible({ timeout: 20_000 });
      });

      test("sign-in from the panel comes back to the same page and its ids", async ({ page }) => {
        await open(page, "/compare?ids=prog-cashout-crew,prog-night-aide", theme);
        await orb(page).click();
        const link = page.locator('#ari-orb-panel a[href^="/sign-in"]').first();
        await expect(link).toBeVisible({ timeout: 15_000 });
        const href = new URL((await link.getAttribute("href"))!, "https://x.invalid");
        // Same page, same ids (the browser may write the comma as %2C; it means the same thing).
        const back = new URL(href.searchParams.get("redirect_url")!, "https://x.invalid");
        expect(back.pathname).toBe("/compare");
        expect(back.searchParams.get("ids")).toBe("prog-cashout-crew,prog-night-aide");
      });

      test("no overlap with the Compare bar, the phone bottom nav or the sidebar", async ({ page }) => {
        await open(page, "/programs", theme, PICKED);
        const bar = page.getByText(/^2 picked/).filter({ visible: true }).locator("xpath=ancestor::div[contains(@class,'fixed')][1]");
        await expect(bar).toBeVisible();
        const o = (await orb(page).boundingBox())!;
        const barBox = (await bar.boundingBox())!;
        expect(overlaps(o, barBox), "orb covers the Compare bar").toBe(false);
        expect(o.y + o.height, "orb sits above the bar").toBeLessThanOrEqual(barBox.y);
        if (size.width < 768) {
          const nav = (await page.locator('nav[aria-label="Main"]').filter({ visible: true }).boundingBox())!;
          expect(overlaps(o, nav), "orb covers the bottom nav").toBe(false);
        } else {
          const side = (await page.getByRole("complementary", { name: "Sidebar" }).boundingBox())!;
          expect(overlaps(o, side), "orb covers the sidebar").toBe(false);
        }
        // And without a Compare bar it still clears the nav.
        await open(page, "/routes", theme);
        const o2 = (await orb(page).boundingBox())!;
        if (size.width < 768) {
          const nav = (await page.locator('nav[aria-label="Main"]').filter({ visible: true }).boundingBox())!;
          expect(overlaps(o2, nav)).toBe(false);
        }
      });

      test("Reduce Motion: no bob and no movement opening or closing; with motion allowed, it bobs", async ({ page }) => {
        await open(page, "/programs", theme, undefined, "no-preference");
        const bob = () => page.locator(".ari-orb-bob").evaluate((e) => getComputedStyle(e).animationName);
        expect(await bob()).toBe("ari-orb-bob");
        await page.emulateMedia({ reducedMotion: "reduce" });
        expect(await bob()).toBe("none");
        await orb(page).click();
        await expect(dialog(page)).toBeVisible();
        const t = await page.locator("#ari-orb-panel").evaluate((e) => ({ d: getComputedStyle(e).transitionDuration, tr: getComputedStyle(e).transform }));
        // The app already shrinks every transition to ~0 under Reduce Motion (0.00001 s), and ours has none of its own.
        expect(t.d.split(",").every((x) => parseFloat(x) <= 0.001)).toBe(true);
        expect(t.tr).toBe("none");
        await page.keyboard.press("Escape");
        await expect(dialog(page)).toBeHidden();
      });

      test("the orb steps aside while the page guide is open", async ({ page }) => {
        await open(page, "/programs", theme);
        await page.getByRole("button", { name: "Show me how" }).filter({ visible: true }).click();
        await expect(page.locator('[role="dialog"][id$="-steps"]')).toBeVisible();
        await expect(orb(page)).toHaveCount(0);
        await page.getByRole("button", { name: "Show me how" }).filter({ visible: true }).click();
        await expect(orb(page)).toBeVisible();
      });

      if (size.width < 768) {
        test("the orb steps aside while the phone More sheet is open", async ({ page }) => {
          await open(page, "/programs", theme);
          await page.getByRole("button", { name: "More" }).click();
          await expect(page.locator("#more-sheet")).toBeVisible();
          await expect(orb(page)).toHaveCount(0);
          await page.getByRole("button", { name: "Close More" }).click();
          await expect(orb(page)).toBeVisible();
        });
      }
    });
  }
}

test.describe("greeting bubble", () => {
  test.use({ viewport: { width: 1280, height: 800 } });
  const hello = (page: Page) => page.getByText("Want me to walk you through it?");

  test("landing page: shown once per visit, then not again after a reload; clicking it opens the panel", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("status").filter({ hasText: "Want me to walk you through it?" })).toBeVisible({ timeout: 6_000 });
    await page.reload();
    await orb(page).first().waitFor();
    await page.waitForTimeout(3_000);
    await expect(hello(page)).toHaveCount(0);
  });

  test("clicking the bubble opens the panel", async ({ page }) => {
    await page.goto("/");
    await hello(page).click({ timeout: 6_000 });
    await expect(dialog(page)).toBeVisible();
    await expect(hello(page)).toHaveCount(0);
  });

  test("never on other pages", async ({ page }) => {
    for (const path of ["/programs", "/routes", "/about"]) {
      await page.goto(path);
      await orb(page).first().waitFor();
      await page.waitForTimeout(3_000);
      await expect(hello(page), path).toHaveCount(0);
    }
  });
});

// Must-hold 1: the orb runs Ask Ari from pages Clerk's proxy doesn't cover. A signed-in person must get Ari's take there,
// not the quick summary. (The unit test src/app/compare/__tests__/askAriFromOrbPages.test.ts proves it with stand-ins.)
test.describe("signed in, from the orb", () => {
  test.use({ viewport: { width: 1280, height: 800 } });
  for (const path of ["/", "/programs"]) {
    test(`on ${path}: Ari's take, not the quick summary`, async ({ page }) => {
      if (!email) {
        expect(requireAri, "SMOKE_REQUIRE_ARI=1 but E2E_CLERK_USER_EMAIL is not set").toBe(false);
        test.skip(true, "E2E_CLERK_USER_EMAIL not set; signed-in orb check skipped");
      }
      test.setTimeout(150_000);
      await page.emulateMedia({ reducedMotion: "reduce" }); // a bobbing orb is not a stable click target for Playwright
      await gotoWithClerkRetry(page, path);
      await withClerkRetry(() => clerk.signIn({ page, emailAddress: email! }), page);
      await reloadWithClerkRetry(page);
      await orb(page).first().waitFor();
      await orb(page).click();
      const panel = page.locator('#ari-orb-panel [data-ari-mode="signed-in"]');
      await panel.waitFor({ timeout: 20_000 });
      await page.locator("#ari-orb-panel").getByRole("button", { name: "Ask Ari", exact: true }).click();
      const heading = page.locator("#ari-orb-panel").getByRole("heading", { level: 3, name: /^(Ari's take|Backup answer \(Ari is unavailable right now\)|Quick summary)$/ });
      await expect(heading).toBeVisible({ timeout: 40_000 });
      // Over today's limit: the server did see the signed-in session (a signed-out person is never told this), but Ari wasn't asked.
      const overLimit = page.getByText(/You've used today's \d+ Ari answers/).filter({ visible: true });
      if (await overLimit.isVisible()) {
        expect(requireAri, "SMOKE_REQUIRE_ARI=1 but the smoke user is over today's Ari limit").toBe(false);
        test.info().annotations.push({ type: "note", description: "over today's limit: session seen by the server, Ari not asked" });
        return;
      }
      await expect(heading, "signed in but got the quick summary (the session did not reach the server)").not.toHaveText("Quick summary");
      if (requireAri) await expect(heading, "SMOKE_REQUIRE_ARI=1 but the backup answer showed").toHaveText("Ari's take");
    });
  }
});

// Idle-tab gap: the session cookie lasts about a minute, and pages without Clerk's proxy never refresh it. The orb refreshes it
// right before it sends the question. Here the cookie is removed (as if it had expired) before asking.
test.describe("signed in, session cookie expired", () => {
  test.use({ viewport: { width: 1280, height: 800 } });
  test("on /programs: the orb refreshes the session first and the person still gets Ari's take", async ({ page, context }) => {
    if (!email) {
      expect(requireAri, "SMOKE_REQUIRE_ARI=1 but E2E_CLERK_USER_EMAIL is not set").toBe(false);
      test.skip(true, "E2E_CLERK_USER_EMAIL not set; signed-in orb check skipped");
    }
    test.setTimeout(150_000);
    await page.emulateMedia({ reducedMotion: "reduce" });
    await gotoWithClerkRetry(page, "/programs");
    await withClerkRetry(() => clerk.signIn({ page, emailAddress: email! }), page);
    await reloadWithClerkRetry(page);
    await orb(page).first().waitFor();
    await orb(page).click();
    await page.locator('#ari-orb-panel [data-ari-mode="signed-in"]').waitFor({ timeout: 20_000 });
    // Expire the session token (the signed-in client cookie stays, as in a real idle tab).
    const gone = (await context.cookies()).filter((c) => /^__session/.test(c.name));
    expect(gone.length, "the session cookie existed").toBeGreaterThan(0);
    await context.clearCookies({ name: /^__session/ });
    expect((await context.cookies()).filter((c) => /^__session/.test(c.name))).toHaveLength(0);
    await page.locator("#ari-orb-panel").getByRole("button", { name: "Ask Ari", exact: true }).click();
    const heading = page.locator("#ari-orb-panel").getByRole("heading", { level: 3, name: /^(Ari's take|Backup answer \(Ari is unavailable right now\)|Quick summary)$/ });
    await expect(heading).toBeVisible({ timeout: 40_000 });
    // Over today's limit still proves the refreshed session reached the server (see above).
    const overLimit = page.getByText(/You've used today's \d+ Ari answers/).filter({ visible: true });
    if (await overLimit.isVisible()) {
      expect(requireAri, "SMOKE_REQUIRE_ARI=1 but the smoke user is over today's Ari limit").toBe(false);
      test.info().annotations.push({ type: "note", description: "over today's limit: refreshed session seen by the server, Ari not asked" });
      return;
    }
    await expect(heading, "session expired and not refreshed: got the quick summary").not.toHaveText("Quick summary");
    if (requireAri) await expect(heading, "SMOKE_REQUIRE_ARI=1 but the backup answer showed").toHaveText("Ari's take");
  });
});

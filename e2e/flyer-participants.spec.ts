import { readFileSync } from "node:fs";
import { expect, test, type Page, type Route } from "@playwright/test";
import { clerk } from "@clerk/testing/playwright";
import { gotoWithClerkRetry, reloadWithClerkRetry, withClerkRetry } from "./helpers/clerkRetry";
import { contrastFailures } from "./helpers/contrast";
import { FLYER_DRAFT_BANNER, mapFlyerAnswer } from "../src/lib/flyer/flyerFields";
import { BROWSE_FLYER_LINE, PARTICIPANT_INTRO, SEND_LABEL } from "../src/lib/flyer/participantPage";
import { SEND_MESSAGES } from "../src/lib/flyer/submitFlyer";
import { PARTICIPANT_LABEL, WAITING_EMPTY, WAITING_TITLE } from "../src/components/WaitingFlyers";

// Flyer Drop v2 (participants), Lance approved Dec 9. Never a real Claude call and never a write: signed-out checks hit
// the real route (it refuses before any call); signed-in checks swap the photo route for a stand-in and block the Send
// action's POST. Approve and Reject are never clicked.
const SAMPLE = readFileSync("e2e/fixtures/sample-flyer.png");
const userEmail = process.env.E2E_CLERK_USER_EMAIL;
const navigatorEmail = process.env.E2E_CLERK_NAVIGATOR_EMAIL;
const ROUTE = "/api/flyer-drop/participant";

const STAND_IN = mapFlyerAnswer(
  JSON.stringify({
    kind: "program_flyer",
    name: "Pier Nine Kitchen Crew",
    orgName: "Pier Nine Community Kitchen",
    area: "Wilmington",
    shortDescription: "Learn commercial kitchen skills alongside a working crew.",
    infoUrl: "https://pier-nine-kitchen.example/crew",
    duration: null,
    payType: "hourly",
    payAmount: "18.50",
    payMaxAmount: null,
    payPeriod: null,
    payMilestones: null,
    payItems: null,
    payExtras: null,
    conditionsNote: "Bring an ID.",
  }),
);
if (!STAND_IN.ok) throw new Error("stand-in draft must map");
const DRAFT_BODY = { ok: true, values: STAND_IN.values, errors: STAND_IN.errors, banner: FLYER_DRAFT_BANNER };

const main = (page: Page) => page.locator("main").filter({ visible: true }).filter({ has: page.locator("h1") });
const field = (page: Page, label: string) => main(page).getByLabel(label, { exact: true });

async function openMore(page: Page) {
  await expect(async () => {
    await page.getByRole("navigation", { name: "Main" }).getByRole("button", { name: "More" }).click();
    await expect(page.getByRole("dialog", { name: "More" })).toBeVisible({ timeout: 1_000 });
  }).toPass({ timeout: 15_000 });
}

async function signIn(page: Page, email: string | undefined, who: string, path: string) {
  test.skip(!email, `${who} test email not set; signed-in checks skipped`);
  test.setTimeout(Math.max(test.info().timeout, 120_000)); // room for a Clerk rate-limit wait
  await gotoWithClerkRetry(page, path);
  await withClerkRetry(() => clerk.signIn({ page, emailAddress: email! }), page);
  await reloadWithClerkRetry(page);
}

// The photo route answers with the stand-in draft; any POST to /flyer-drop (the Send action) is aborted, so nothing is
// ever saved. Awaited before any click.
async function standIn(page: Page) {
  const uploads: Buffer[] = [];
  const sends: string[] = [];
  await page.route(`**${ROUTE}`, async (route: Route) => {
    uploads.push(route.request().postDataBuffer() ?? Buffer.alloc(0));
    await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(DRAFT_BODY) });
  });
  await page.route("**/flyer-drop**", async (route) => {
    if (route.request().method() === "POST" && !route.request().url().includes("/api/")) {
      sends.push(route.request().url());
      return route.abort();
    }
    return route.fallback();
  });
  return { uploads, sends };
}

async function pickSample(page: Page) {
  const [chooser] = await Promise.all([page.waitForEvent("filechooser"), main(page).getByRole("button", { name: "Take or choose a photo" }).click()]);
  await chooser.setFiles({ name: "flyer.png", mimeType: "image/png", buffer: SAMPLE });
  await expect(main(page).locator("[data-form-notice]")).toHaveText(FLYER_DRAFT_BANNER);
}

test.describe("signed out (the real route; it refuses before any Claude call)", () => {
  test("POST the participant route: 401, never cached; GET: 405", async ({ request }) => {
    const res = await request.post(ROUTE, { multipart: { photo: { name: "flyer.png", mimeType: "image/png", buffer: SAMPLE } } });
    expect(res.status()).toBe(401);
    expect(res.headers()["cache-control"]).toBe("no-store");
    expect(await res.json()).toMatchObject({ ok: false, reason: "signed_out" });
    expect((await request.get(ROUTE)).status()).toBe(405);
  });

  test("/flyer-drop: sign-in line and a Sign in button that comes back here; no photo button, no form", async ({ page }) => {
    await page.goto("/flyer-drop");
    await expect(main(page).getByRole("heading", { level: 1, name: "Send a flyer" })).toBeVisible();
    await expect(main(page).getByText(SEND_MESSAGES.signedOut)).toBeVisible();
    const signIn = main(page).getByRole("link", { name: "Sign in" });
    await expect(signIn).toHaveAttribute("href", "/sign-in?redirect_url=%2Fflyer-drop");
    await expect(page.getByRole("button", { name: "Take or choose a photo" })).toHaveCount(0);
    await expect(main(page).locator("form")).toHaveCount(0);
  });

  // Dec 11 (Lance approved): the link moved from under the list to a slim line right under the intro; this test pinned the old spot.
  test("Browse: the flyer link is a slim line right under the intro (above the first card), teal-green, and opens /flyer-drop", async ({ page }) => {
    await page.goto("/programs");
    const link = main(page).getByRole("link", { name: BROWSE_FLYER_LINE });
    await expect(link).toBeVisible();
    const intro = (await main(page).getByText("Check Compare on 2 or 3 programs to see where each one led.").boundingBox())!;
    const box = (await link.boundingBox())!;
    const firstCard = (await main(page).locator("article").first().boundingBox())!;
    expect(box.y).toBeGreaterThanOrEqual(intro.y + intro.height);
    expect(box.y - (intro.y + intro.height)).toBeLessThan(40);
    expect(box.y + box.height).toBeLessThanOrEqual(firstCard.y);
    expect(box.height).toBeGreaterThanOrEqual(44);
    expect(box.height).toBeLessThan(52);
    await expect(link).toHaveClass(/\blift\b/);
    await expect(link).toHaveClass(/border-alt-text/);
    await expect(link).not.toHaveClass(/bg-action/);
    await link.click();
    await expect(page).toHaveURL(/\/flyer-drop$/);
  });

  test("390: the Browse flyer link wraps inside the screen (no sideways scroll), at least 44 px tall", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/programs");
    const link = main(page).getByRole("link", { name: BROWSE_FLYER_LINE });
    await link.scrollIntoViewIfNeeded();
    expect(await link.evaluate((a) => a.scrollWidth <= a.clientWidth)).toBe(true);
    expect((await link.boundingBox())!.y).toBeLessThan((await main(page).locator("article").first().boundingBox())!.y);
    expect((await link.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  });

  test("public pages never show the participant label", async ({ page }) => {
    for (const path of ["/programs", "/compare", "/routes", "/stack"]) {
      await page.goto(path);
      await expect(page.getByText(PARTICIPANT_LABEL), path).toHaveCount(0);
    }
  });
});

test.describe("nav item", () => {
  test("1280: 'Send a flyer' (camera icon) right under Build my stack, highlighted on /flyer-drop only", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/programs");
    const nav = page.getByRole("navigation", { name: "Main" });
    const links = await nav.getByRole("link").allTextContents();
    expect(links.indexOf("Send a flyer")).toBe(links.indexOf("Build my stack") + 1);
    const item = nav.getByRole("link", { name: "Send a flyer" });
    await expect(item.locator("svg")).toHaveCount(1);
    await expect(item).not.toHaveAttribute("aria-current", "page");
    await item.click();
    await expect(page).toHaveURL(/\/flyer-drop$/);
    await expect(item).toHaveAttribute("aria-current", "page");
    await expect(nav.getByRole("link", { name: "Browse" })).not.toHaveAttribute("aria-current", "page");
  });

  test("390: in More (not the bottom bar), under Build my stack; More is highlighted on /flyer-drop", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/programs");
    const nav = page.getByRole("navigation", { name: "Main" });
    await expect(nav.getByRole("link", { name: "Send a flyer" })).toHaveCount(0);
    await openMore(page);
    const sheet = page.getByRole("dialog", { name: "More" });
    const links = await sheet.getByRole("link").allTextContents();
    expect(links.indexOf("Send a flyer")).toBe(links.indexOf("Build my stack") + 1);
    await sheet.getByRole("link", { name: "Send a flyer" }).click();
    await expect(page).toHaveURL(/\/flyer-drop$/);
    await expect(nav.getByRole("button", { name: "More" })).toHaveClass(/bg-action/);
    await openMore(page);
    await expect(sheet.getByRole("link", { name: "Send a flyer" })).toHaveAttribute("aria-current", "page");
  });
});

for (const viewport of [{ width: 390, height: 844 }, { width: 1280, height: 800 }]) {
  test.describe(`participant at ${viewport.width} px (stand-in for Claude; Send blocked)`, () => {
    test.use({ viewport });

    test("photo → draft fills the form, no conditions picker → Send to a navigator posts once and is blocked", async ({ page }) => {
      await signIn(page, userEmail, "Participant", "/flyer-drop");
      const { uploads, sends } = await standIn(page);
      await gotoWithClerkRetry(page, "/flyer-drop");
      await expect(main(page).getByText(PARTICIPANT_INTRO)).toBeVisible();
      await expect(main(page).locator(`[data-flyer-endpoint="${ROUTE}"]`)).toHaveCount(1);
      await pickSample(page);
      expect(uploads).toHaveLength(1);
      await expect(field(page, "Program name")).toHaveValue("Pier Nine Kitchen Crew");
      await expect(field(page, "Pay amount (dollars)")).toHaveValue("18.50");
      await expect(field(page, "Are there conditions to get paid?")).toHaveCount(0); // the server always saves Unknown
      await expect(field(page, "Where you learned this")).toHaveValue("Program flyer");
      const send = main(page).getByRole("button", { name: SEND_LABEL });
      expect((await send.boundingBox())!.height).toBeGreaterThanOrEqual(44);
      await expect(main(page).getByRole("button", { name: "Add program" })).toHaveCount(0);
      await send.click();
      await expect.poll(() => sends.length).toBe(1);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    });

    test("the Sent panel shows what's left today, and an odd address shows only 'Sent…'", async ({ page }) => {
      await signIn(page, userEmail, "Participant", "/flyer-drop?sent=2");
      await gotoWithClerkRetry(page, "/flyer-drop?sent=2");
      const status = main(page).getByRole("status").filter({ hasText: SEND_MESSAGES.sent });
      await expect(status).toContainText("You can send 2 more today.");
      await gotoWithClerkRetry(page, "/flyer-drop?sent=0");
      await expect(main(page).getByRole("status").filter({ hasText: SEND_MESSAGES.sent })).toContainText(SEND_MESSAGES.cap);
      await gotoWithClerkRetry(page, "/flyer-drop?sent=99");
      await expect(main(page).getByRole("status").filter({ hasText: SEND_MESSAGES.sent })).toHaveText(SEND_MESSAGES.sent);
      await expect(main(page).getByRole("link", { name: "Back to programs" })).toHaveAttribute("href", "/programs");
    });

    test("navigator: 'Waiting for you' sits above Pending reports (read only; nothing clicked)", async ({ page }) => {
      await signIn(page, navigatorEmail, "Navigator", "/navigator");
      const waiting = main(page).getByRole("heading", { name: WAITING_TITLE });
      await expect(waiting).toBeVisible();
      const pending = main(page).getByRole("heading", { name: /Pending reports/ });
      expect((await waiting.boundingBox())!.y).toBeLessThan((await pending.boundingBox())!.y);
      // Either the empty line or rows, each labeled as a participant's flyer.
      const section = main(page).getByRole("region", { name: WAITING_TITLE });
      const rows = section.locator("li");
      if ((await rows.count()) === 0) await expect(section.getByText(WAITING_EMPTY)).toBeVisible();
      else await expect(rows.first()).toContainText(PARTICIPANT_LABEL);
    });
  });
}

for (const theme of ["light", "dark"] as const) {
  for (const viewport of [{ width: 390, height: 844 }, { width: 1280, height: 800 }]) {
    test(`${theme} at ${viewport.width}: the participant photo panel and draft banner meet AA`, async ({ page }) => {
      await page.addInitScript((t) => window.localStorage.setItem("reroute.theme", t), theme);
      await page.setViewportSize(viewport);
      await signIn(page, userEmail, "Participant", "/flyer-drop");
      await standIn(page);
      await gotoWithClerkRetry(page, "/flyer-drop");
      await pickSample(page);
      expect(await page.evaluate(() => document.documentElement.classList.contains("dark"))).toBe(theme === "dark");
      const r = await contrastFailures(page, "main section[aria-labelledby=flyer-drop-title], main [data-form-notice]");
      expect(r.perRoot).toHaveLength(2);
      expect(Math.min(...r.perRoot)).toBeGreaterThan(0);
      expect(r.fails).toEqual([]);
    });

    test(`${theme} at ${viewport.width}: signed-out page and the Browse flyer link meet AA`, async ({ page }) => {
      await page.addInitScript((t) => window.localStorage.setItem("reroute.theme", t), theme);
      await page.setViewportSize(viewport);
      await page.goto("/programs");
      await main(page).getByRole("link", { name: BROWSE_FLYER_LINE }).scrollIntoViewIfNeeded();
      const a = await contrastFailures(page, `main a[href="/flyer-drop"]`);
      expect(a.fails).toEqual([]);
      await page.goto("/flyer-drop");
      await expect(main(page).getByText(SEND_MESSAGES.signedOut)).toBeVisible();
      const b = await contrastFailures(page, "main");
      expect(b.fails).toEqual([]);
    });
  }
}

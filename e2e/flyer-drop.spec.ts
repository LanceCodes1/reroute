import { readFileSync } from "node:fs";
import { expect, test, type Page, type Route } from "@playwright/test";
import { clerk } from "@clerk/testing/playwright";
import { gotoWithClerkRetry, reloadWithClerkRetry, withClerkRetry } from "./helpers/clerkRetry";
import { contrastFailures } from "./helpers/contrast";
import { FLYER_DRAFT_BANNER, mapFlyerAnswer } from "../src/lib/flyer/flyerFields";

// Flyer Drop v1 (Lance, Dec 9). Never a real Claude call: signed-out checks hit the real route, which refuses before any
// call; signed-in checks swap the route for a stand-in answer. Save is never pressed, so nothing is written.
const SAMPLE = readFileSync("e2e/fixtures/sample-flyer.png");
const navigatorEmail = process.env.E2E_CLERK_NAVIGATOR_EMAIL;
const NEW_FROM_FLYER = "/navigator/programs/new?from=flyer";

// What the route returns for sample-flyer.png, built with the real mapping (a stand-in for Claude's answer).
const STAND_IN = mapFlyerAnswer(
  JSON.stringify({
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

test.describe("signed out (the real route; it refuses before any Claude call)", () => {
  test("POST /api/flyer-drop with a flyer photo: 401, never cached; GET: 405", async ({ request }) => {
    const res = await request.post("/api/flyer-drop", { multipart: { photo: { name: "flyer.png", mimeType: "image/png", buffer: SAMPLE } } });
    expect(res.status()).toBe(401);
    expect(res.headers()["cache-control"]).toBe("no-store");
    expect(await res.json()).toMatchObject({ ok: false, reason: "signed_out" });
    expect((await request.get("/api/flyer-drop")).status()).toBe(405);
  });

  test("the photo page isn't there for visitors; the example page points to Admin · Navigator", async ({ page }) => {
    // The page's existing server gate shows its not-found page (streamed, so the status stays 200): no panel, no form.
    await page.goto(NEW_FROM_FLYER);
    await expect(page.getByText("We can't find that page.").filter({ visible: true })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Add from a flyer" })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Take or choose a photo" })).toHaveCount(0);
    await expect(page.locator("form")).toHaveCount(0);
    await page.goto("/whats-next/flyer-drop");
    await main(page).getByRole("link", { name: "Try it: Add from a flyer, in Admin · Navigator →" }).click();
    await expect(page).toHaveURL(/\/navigator$/);
    await expect(page.getByText("Sign in to use Admin · Navigator tools.").filter({ visible: true })).toBeVisible();
  });
});

async function signInAsNavigator(page: Page) {
  test.skip(!navigatorEmail, "E2E_CLERK_NAVIGATOR_EMAIL not set; signed-in Flyer Drop checks skipped");
  test.setTimeout(Math.max(test.info().timeout, 120_000)); // room for a Clerk rate-limit wait
  await gotoWithClerkRetry(page, "/navigator");
  await withClerkRetry(() => clerk.signIn({ page, emailAddress: navigatorEmail! }), page);
  await reloadWithClerkRetry(page);
}

// The stand-in for the photo route. Records what was uploaded; never reaches Claude.
// Awaited before any click, so a real Claude call can never slip through (review fix).
async function standIn(page: Page, reply: { status: number; body: object } = { status: 200, body: DRAFT_BODY }) {
  const uploads: Buffer[] = [];
  await page.route("**/api/flyer-drop", async (route: Route) => {
    uploads.push(route.request().postDataBuffer() ?? Buffer.alloc(0));
    await route.fulfill({ status: reply.status, contentType: "application/json", body: JSON.stringify(reply.body) });
  });
  // Any other server action (Save) is blocked, so nothing can be written even by mistake.
  await page.route("**/navigator/programs/new**", async (route) => {
    if (route.request().method() === "POST") return route.abort();
    return route.fallback();
  });
  return uploads;
}

const field = (page: Page, label: string) => main(page).getByLabel(label, { exact: true });

for (const viewport of [{ width: 390, height: 844 }, { width: 1280, height: 800 }]) {
  test.describe(`navigator at ${viewport.width} px (stand-in for Claude)`, () => {
    test.use({ viewport });

    test("Add from a flyer → the photo picker opens → the draft fills the form with the banner; blanks stay blank", async ({ page }) => {
      await signInAsNavigator(page);
      const uploads = await standIn(page);
      await main(page).getByRole("link", { name: "Add from a flyer" }).click();
      await expect(page).toHaveURL(/\/navigator\/programs\/new\?from=flyer$/);
      const pick = main(page).getByRole("button", { name: "Take or choose a photo" });
      expect((await pick.boundingBox())!.height).toBeGreaterThanOrEqual(44);
      // The picker opens (the phone offers camera or library), for JPG, PNG or WebP only.
      const [chooser] = await Promise.all([page.waitForEvent("filechooser"), pick.click()]);
      expect(await chooser.element().getAttribute("accept")).toBe("image/jpeg,image/png,image/webp");
      await chooser.setFiles({ name: "flyer.png", mimeType: "image/png", buffer: SAMPLE });

      await expect(main(page).locator("[data-form-notice]")).toHaveText(FLYER_DRAFT_BANNER);
      await expect(field(page, "Program name")).toHaveValue("Pier Nine Kitchen Crew");
      await expect(field(page, "Organization running it")).toHaveValue("Pier Nine Community Kitchen");
      await expect(field(page, "Area")).toHaveValue("Wilmington");
      await expect(field(page, "Info link")).toHaveValue("https://pier-nine-kitchen.example/crew");
      await expect(field(page, "How does it pay?")).toHaveValue("hourly");
      await expect(field(page, "Pay amount (dollars)")).toHaveValue("18.50");
      await expect(field(page, "How long it lasts")).toHaveValue(""); // the flyer doesn't say
      await expect(field(page, "Are there conditions to get paid?")).toHaveValue("unknown"); // always Unknown in a draft
      // Dec 9 (Lance): code fills "Where you learned this" with "Program flyer"; the navigator can still change it.
      await expect(field(page, "Where you learned this")).toHaveValue("Program flyer");
      await expect(field(page, "Where you learned this")).toBeEditable();
      await expect(main(page).getByRole("button", { name: "Add program" })).toBeEnabled(); // nothing saved until pressed
      expect(uploads).toHaveLength(1);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    });

    test("a failure or timeout says so plainly, and the form still works by hand", async ({ page }) => {
      await signInAsNavigator(page);
      await standIn(page, { status: 504, body: { ok: false, reason: "timeout", message: "Reading the flyer took too long. Try again. You can still fill in the form by hand." } });
      await gotoWithClerkRetry(page, NEW_FROM_FLYER);
      const [chooser] = await Promise.all([page.waitForEvent("filechooser"), main(page).getByRole("button", { name: "Take or choose a photo" }).click()]);
      await chooser.setFiles({ name: "flyer.png", mimeType: "image/png", buffer: SAMPLE });
      await expect(main(page).getByRole("alert").filter({ hasText: "Reading the flyer took too long" })).toBeVisible();
      await expect(main(page).locator("[data-form-notice]")).toHaveCount(0);
      await field(page, "Program name").fill("Typed by hand");
      await expect(field(page, "Program name")).toHaveValue("Typed by hand");
    });
  });
}

test("phone size: a large photo is shrunk to 1,600 px (JPEG, under 4 MB) before upload", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await signInAsNavigator(page);
  const uploads = await standIn(page);
  await gotoWithClerkRetry(page, NEW_FROM_FLYER);
  await main(page).getByRole("button", { name: "Take or choose a photo" }).waitFor();
  // A 4032 × 3024 noisy photo (like a phone camera's), made in the page and handed to the picker.
  const original = await page.evaluate(async () => {
    const c = document.createElement("canvas");
    c.width = 4032;
    c.height = 3024;
    const ctx = c.getContext("2d")!;
    const img = ctx.createImageData(c.width, c.height);
    for (let i = 0; i < img.data.length; i += 4) {
      img.data[i] = (i * 7919) % 251;
      img.data[i + 1] = (i * 104729) % 241;
      img.data[i + 2] = (i * 1299709) % 239;
      img.data[i + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
    const blob = await new Promise<Blob>((r) => c.toBlob((b) => r(b!), "image/jpeg", 0.98));
    const input = document.querySelector<HTMLInputElement>("#flyer-photo")!;
    const dt = new DataTransfer();
    dt.items.add(new File([blob], "phone-photo.jpg", { type: "image/jpeg" }));
    input.files = dt.files;
    input.dispatchEvent(new Event("change", { bubbles: true }));
    return blob.size;
  });
  expect(original).toBeGreaterThan(4 * 1024 * 1024); // bigger than the route allows
  await expect(main(page).locator("[data-form-notice]")).toBeVisible();
  expect(uploads).toHaveLength(1);
  const body = uploads[0];
  const start = body.indexOf(Buffer.from([0xff, 0xd8, 0xff]));
  expect(start, "a JPEG was uploaded").toBeGreaterThan(0);
  expect(body.length).toBeLessThan(4 * 1024 * 1024);
  // Read the JPEG's size from its frame header (SOF0/SOF2).
  let w = 0;
  let h = 0;
  for (let i = start + 2; i < body.length - 9; i++) {
    if (body[i] === 0xff && (body[i + 1] === 0xc0 || body[i + 1] === 0xc2)) {
      h = body.readUInt16BE(i + 5);
      w = body.readUInt16BE(i + 7);
      break;
    }
  }
  expect([w, h]).toEqual([1600, 1200]);
});

for (const theme of ["light", "dark"] as const) {
  for (const viewport of [{ width: 390, height: 844 }, { width: 1280, height: 800 }]) {
    test(`${theme} at ${viewport.width}: the photo panel and the draft banner meet AA`, async ({ page }) => {
      await page.addInitScript((t) => window.localStorage.setItem("reroute.theme", t), theme);
      await page.setViewportSize(viewport);
      await signInAsNavigator(page);
      await standIn(page);
      await gotoWithClerkRetry(page, NEW_FROM_FLYER);
      const [chooser] = await Promise.all([page.waitForEvent("filechooser"), main(page).getByRole("button", { name: "Take or choose a photo" }).click()]);
      await chooser.setFiles({ name: "flyer.png", mimeType: "image/png", buffer: SAMPLE });
      await expect(main(page).locator("[data-form-notice]")).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.classList.contains("dark"))).toBe(theme === "dark");
      const r = await contrastFailures(page, "main section[aria-labelledby=flyer-drop-title], main [data-form-notice]");
      expect(r.perRoot).toHaveLength(2);
      expect(Math.min(...r.perRoot)).toBeGreaterThan(0);
      expect(r.fails).toEqual([]);
      if (process.env.FLYER_SHOTS) await page.screenshot({ path: `docs/design/references/flyer-drop/flyer-${theme}-${viewport.width}.png`, fullPage: true });
    });
  }
}

// Admin additions (Lance, Dec 9): the Flyer Drop card at the top of /navigator, and "Show me how" there.
const guideButton = (page: Page) => page.getByRole("button", { name: "Show me how" });
const guidePanel = (page: Page) => page.getByRole("dialog", { name: /How this page works/ });

for (const viewport of [{ width: 390, height: 844 }, { width: 1280, height: 800 }]) {
  test.describe(`/navigator guide and card at ${viewport.width} px`, () => {
    test.use({ viewport });

    test("signed out: Show me how by the title gives visitor steps that only name what's on the page; Esc returns focus", async ({ page }) => {
      await page.goto("/navigator");
      const h1 = page.getByRole("heading", { level: 1, name: "Admin · Navigator" });
      await h1.waitFor();
      await page.waitForTimeout(400); // hydrated
      const button = guideButton(page);
      await expect(button).toBeVisible();
      const [b, t] = [(await button.boundingBox())!, (await h1.boundingBox())!];
      expect(b.height).toBeGreaterThanOrEqual(44);
      expect(Math.abs(b.y + b.height / 2 - (t.y + t.height / 2))).toBeLessThanOrEqual(64);
      await expect(main(page).locator("[data-flyer-card]")).toHaveCount(0);
      // Keyboard: focus the button, open with Enter, close with Esc.
      await button.focus();
      await page.keyboard.press("Enter");
      await expect(guidePanel(page)).toBeVisible();
      await expect(guidePanel(page).getByRole("listitem")).toHaveCount(2);
      await expect(guidePanel(page)).toContainText("Sign in");
      await expect(guidePanel(page)).not.toContainText("Add from a flyer");
      await expect(main(page).getByRole("link", { name: "Sign in", exact: true })).toBeVisible(); // the bold control is there
      await page.keyboard.press("Escape");
      await expect(guidePanel(page)).toHaveCount(0);
      await expect(button).toBeFocused();
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    });

    test("navigator: the card is at the top with the camera icon, Lance's line and one button; the guide's controls are all on the page; keyboard works", async ({ page }) => {
      await signInAsNavigator(page);
      const card = main(page).locator("[data-flyer-card]");
      await expect(card).toBeVisible();
      await expect(card.getByRole("heading", { level: 2 })).toHaveText("Add from a flyer");
      await expect(card).toContainText("Snap a program flyer. Reroute drafts the listing; you check every field before it counts.");
      await expect(card.locator("svg.lucide-camera").first()).toBeVisible();
      await expect(card.getByRole("link")).toHaveCount(1);
      const y = (await card.boundingBox())!.y;
      expect(y).toBeLessThan((await main(page).getByRole("heading", { name: "Pending reports" }).boundingBox())!.y);
      // Show me how: three steps, and every bold control is really on this page.
      await page.waitForTimeout(400);
      await guideButton(page).click();
      await expect(guidePanel(page).getByRole("listitem")).toHaveCount(3);
      await expect(main(page).getByRole("link", { name: "Add from a flyer" })).toBeVisible();
      await expect(main(page).getByRole("link", { name: "Add program", exact: true })).toBeVisible();
      await guidePanel(page).getByRole("button", { name: "Got it" }).click();
      // Keyboard: the card's button opens the photo page.
      await card.getByRole("link", { name: "Add from a flyer" }).focus();
      await page.keyboard.press("Enter");
      await expect(page).toHaveURL(/\/navigator\/programs\/new\?from=flyer$/);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    });

    for (const theme of ["light", "dark"] as const) {
      test(`navigator, ${theme}: the card and the open guide meet AA`, async ({ page }) => {
        await page.addInitScript((t) => window.localStorage.setItem("reroute.theme", t), theme);
        await signInAsNavigator(page);
        await main(page).locator("[data-flyer-card]").waitFor();
        await page.waitForTimeout(400);
        await guideButton(page).click();
        await expect(guidePanel(page)).toBeVisible();
        expect(await page.evaluate(() => document.documentElement.classList.contains("dark"))).toBe(theme === "dark");
        const r = await contrastFailures(page, "main [data-flyer-card], [role=dialog][aria-labelledby]");
        expect(r.perRoot).toHaveLength(2);
        expect(Math.min(...r.perRoot)).toBeGreaterThan(0);
        expect(r.fails).toEqual([]);
      });
    }
  });
}

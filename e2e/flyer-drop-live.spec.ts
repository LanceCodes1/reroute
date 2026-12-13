import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import { clerk } from "@clerk/testing/playwright";
import { gotoWithClerkRetry, reloadWithClerkRetry, withClerkRetry } from "./helpers/clerkRetry";

// Flyer Drop LIVE check (Lance, Dec 9). Opt-in only: runs when FLYER_LIVE=1, skipped otherwise, so it is never part of
// the normal smoke. It makes a REAL Claude call per flyer (2 of the navigator's 20 a day). Save is never pressed, and
// any POST to the form page is blocked, so nothing is written.
//
// Every field is a soft check, so one run reports every difference. The checks are Lance's, as given: a field that comes
// back different is reported, never loosened without his OK. Fields the Add program form doesn't have (yet) are
// reported as "the form has no ... field" when a value was expected, and pass as blank when blank was expected.
const live = process.env.FLYER_LIVE === "1";
const navigatorEmail = process.env.E2E_CLERK_NAVIGATOR_EMAIL;
const NEW_FROM_FLYER = "/navigator/programs/new?from=flyer";

type Expect = { label: string; value: string | RegExp; why?: string };
type Flyer = {
  file: string;
  title: string;
  filled: Expect[]; // must hold this value
  blank: string[]; // must be empty (or not on the form at all)
};

const FLYERS: Flyer[] = [
  {
    file: "e2e/fixtures/flyers/Bridgeway-flyer-photo.jpg",
    title: "Bridgeway",
    filled: [
      // The name holds the program's name, not the "PAID TRAINING" banner above it.
      { label: "Program name", value: /^(?!.*PAID TRAINING).*Community Navigator & Case Manager Pathway/i },
      { label: "Organization running it", value: "Bridgeway Community Partners" },
      { label: "Area", value: "Los Angeles" },
      { label: "How does it pay?", value: "hourly" },
      { label: "Pay amount (dollars)", value: /^25(\.00)?$/ },
      { label: "How long it lasts", value: "12 weeks" },
      { label: "Hours per week", value: "30" },
      { label: "Credential earned", value: "Community Health Worker certificate" },
      { label: "What you do", value: /(?=[\s\S]*case notes)(?=[\s\S]*resource referrals)(?=[\s\S]*outreach)/i },
      { label: "Are there conditions to get paid?", value: "unknown" },
      { label: "Conditions note", value: "Must attend 90% of sessions to stay paid" },
      // The form requires a scheme, so https:// is added; the rest is the flyer's address.
      { label: "Info link", value: /^https:\/\/bridgeway\.example\.org\/?$/ },
    ],
    blank: ["Wage after", "Hours after", "Yearly growth", "First pay day", "Requirements", "Rules", "Days", "Total hours"],
  },
  {
    file: "e2e/fixtures/flyers/Harbor-Lights-flyer-photo.jpg",
    title: "Harbor Lights",
    filled: [
      { label: "Program name", value: /^(?!.*PAID TRAINING).*Harbor Lights Welding Pathway/i },
      { label: "Organization running it", value: "Seaside Trades Collective" },
      { label: "Area", value: "Long Beach" },
      { label: "How does it pay?", value: "hourly" },
      { label: "Pay amount (dollars)", value: /^18(\.00)?$/ },
      { label: "How long it lasts", value: "12 weeks" },
      { label: "Hours per week", value: "30" },
      { label: "Credential earned", value: "AWS D1.1 welding certification" },
      { label: "Are there conditions to get paid?", value: "unknown" },
      { label: "Conditions note", value: "Must attend 90% of sessions to stay paid" },
      { label: "Info link", value: /^https:\/\/harborlights\.example\.org\/?$/ },
    ],
    // The Harbor Lights flyer lists nothing you do, so What you do stays blank.
    blank: ["What you do", "Wage after", "Hours after", "Yearly growth", "First pay day", "Requirements", "Rules", "Days", "Total hours"],
  },
];

const main = (page: Page) => page.locator("main").filter({ visible: true }).filter({ has: page.locator("h1") });

// A label match that also finds "Wage after (low)" etc.: exact first, then starts-with.
function fieldFor(page: Page, label: string) {
  return main(page).getByLabel(new RegExp(`^${label.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`, "i"));
}

test.describe("Flyer Drop live (real Claude call; opt-in with FLYER_LIVE=1)", () => {
  test.skip(!live, "Opt-in only: set FLYER_LIVE=1 to run the real Claude check.");

  for (const flyer of FLYERS) {
    test(`${flyer.title}: the draft from the phone photo matches the flyer (Save never pressed)`, async ({ page }) => {
      expect(navigatorEmail, "FLYER_LIVE=1 needs E2E_CLERK_NAVIGATOR_EMAIL (the navigator test account)").toBeTruthy();
      test.setTimeout(150_000);
      // Nothing can be saved: any POST to the form page (the Save action) is aborted.
      await page.route("**/navigator/programs/new**", (route) => (route.request().method() === "POST" ? route.abort() : route.fallback()));

      await gotoWithClerkRetry(page, "/navigator");
      await withClerkRetry(() => clerk.signIn({ page, emailAddress: navigatorEmail! }), page);
      await reloadWithClerkRetry(page);
      await gotoWithClerkRetry(page, NEW_FROM_FLYER);

      const reply = page.waitForResponse((r) => r.url().includes("/api/flyer-drop") && r.request().method() === "POST", { timeout: 60_000 });
      const [chooser] = await Promise.all([page.waitForEvent("filechooser"), main(page).getByRole("button", { name: "Take or choose a photo" }).click()]);
      await chooser.setFiles({ name: flyer.file.split("/").pop()!, mimeType: "image/jpeg", buffer: readFileSync(flyer.file) });
      const res = await reply;
      expect(res.status(), `the route answered ${res.status()}: ${await res.text()}`).toBe(200);
      await expect(main(page).locator("[data-form-notice]")).toHaveText("AI draft from a flyer: check every field.");

      const report: string[] = [];
      for (const f of flyer.filled) {
        const el = fieldFor(page, f.label);
        if ((await el.count()) === 0) {
          report.push(`${f.label}: the Add program form has no such field (expected ${String(f.value)})`);
          expect.soft(0, `${flyer.title}: the Add program form has no "${f.label}" field (expected ${String(f.value)})`).toBe(1);
          continue;
        }
        const got = await el.first().inputValue();
        const ok = typeof f.value === "string" ? got === f.value : f.value.test(got);
        if (!ok) report.push(`${f.label}: got ${JSON.stringify(got)}, expected ${String(f.value)}`);
        expect.soft(ok, `${flyer.title} · ${f.label}: got ${JSON.stringify(got)}, expected ${String(f.value)}`).toBe(true);
      }
      for (const label of flyer.blank) {
        const el = fieldFor(page, label);
        const n = await el.count();
        for (let i = 0; i < n; i++) {
          const got = await el.nth(i).inputValue();
          if (got !== "") report.push(`${label}: should be blank, got ${JSON.stringify(got)}`);
          expect.soft(got, `${flyer.title} · ${label} should be blank`).toBe("");
        }
      }
      // One readable list for the log, whatever happened.
      test.info().annotations.push({ type: `${flyer.title} differences`, description: report.length ? report.join(" | ") : "none" });
      console.log(`FLYER LIVE ${flyer.title}: ${report.length ? report.join(" | ") : "all fields as expected"}`);
    });
  }
});

// Photo vs clean (Lance, Dec 12): three tray flyers now show real-world photos. Each photo must read the same pay, length
// and site as its clean PNG. Same opt-in (FLYER_LIVE=1), same no-save guard; 2 real Claude calls per pair.
const PAIRS = [
  { title: "Northgate (taped in a window)", clean: "public/sample-flyers/northgate-farm.png", photo: "public/sample-flyers/northgate-farm-photo.jpg" },
  { title: "Lakeview (held in a hand)", clean: "public/sample-flyers/lakeview-forklift.png", photo: "public/sample-flyers/lakeview-forklift-photo.jpg" },
  { title: "Sunline (on a table)", clean: "public/sample-flyers/sunline-solar.png", photo: "public/sample-flyers/sunline-solar-photo.jpg" },
];
const PAIR_FIELDS = ["payType", "payAmount", "payMaxAmount", "payPeriod", "payMilestones", "duration", "infoUrl"]; // pay, length, site

async function readDraft(page: Page, file: string): Promise<Record<string, string>> {
  await gotoWithClerkRetry(page, NEW_FROM_FLYER);
  const reply = page.waitForResponse((r) => r.url().includes("/api/flyer-drop") && r.request().method() === "POST", { timeout: 60_000 });
  const [chooser] = await Promise.all([page.waitForEvent("filechooser"), main(page).getByRole("button", { name: "Take or choose a photo" }).click()]);
  await chooser.setFiles({ name: file.split("/").pop()!, mimeType: file.endsWith(".png") ? "image/png" : "image/jpeg", buffer: readFileSync(file) });
  const res = await reply;
  expect(res.status(), `the route answered ${res.status()}: ${await res.text()}`).toBe(200);
  await expect(main(page).locator("[data-form-notice]")).toHaveText("AI draft from a flyer: check every field.");
  const out: Record<string, string> = {};
  for (const name of PAIR_FIELDS) {
    const el = main(page).locator(`[name="${name}"]`);
    out[name] = (await el.count()) ? await el.first().inputValue() : "(not on the form)";
  }
  return out;
}

test.describe("Flyer Drop live: each photo reads like its clean flyer (opt-in with FLYER_LIVE=1)", () => {
  test.skip(!live, "Opt-in only: set FLYER_LIVE=1 to run the real Claude check.");

  for (const pair of PAIRS) {
    test(`${pair.title}: same pay, length and site as the clean version (Save never pressed)`, async ({ page }) => {
      expect(navigatorEmail, "FLYER_LIVE=1 needs E2E_CLERK_NAVIGATOR_EMAIL (the navigator test account)").toBeTruthy();
      test.setTimeout(240_000);
      await page.route("**/navigator/programs/new**", (route) => (route.request().method() === "POST" ? route.abort() : route.fallback()));
      await gotoWithClerkRetry(page, "/navigator");
      await withClerkRetry(() => clerk.signIn({ page, emailAddress: navigatorEmail! }), page);
      await reloadWithClerkRetry(page);

      const clean = await readDraft(page, pair.clean);
      const photo = await readDraft(page, pair.photo);
      console.log(`FLYER PAIR ${pair.title}: clean ${JSON.stringify(clean)} | photo ${JSON.stringify(photo)}`);
      expect(clean.payType, `${pair.title}: the clean flyer's pay type`).not.toBe("");
      for (const name of PAIR_FIELDS) expect.soft(photo[name], `${pair.title} · ${name}: photo vs clean`).toBe(clean[name]);
    });
  }
});

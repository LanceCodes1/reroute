import { expect, test, type Locator, type Page } from "@playwright/test";
import { clerk } from "@clerk/testing/playwright";

// Demo backup recording (tracker V5): a slow, narratable walkthrough of production, saved as video.
// landing → Explore programs → pick the demo trio → Compare → Path Builder → sign in → Ask Ari → Build my stack →
// Routes (all three tabs) → About. About 2 s on each screen. If Ari shows a backup answer, it asks once more.
const OUT_DIR = "docs/demo";
const TEMP_VIDEO_DIR = "test-results/demo/raw-video";
const BACKUP = "Backup answer (Ari is unavailable right now)";
const TRIO = ["CashOut Crew", "Overnight Resident Aide", "Peer Support Specialist Scholarship"];

const DEVICES = [
  { name: "desktop", file: "backup-walkthrough.webm", viewport: { width: 1280, height: 720 }, phone: false },
  { name: "phone", file: "backup-walkthrough-phone.webm", viewport: { width: 390, height: 844 }, phone: true },
] as const;

const pause = (page: Page, ms = 2000) => page.waitForTimeout(ms);

// Smooth scroll so the viewer can follow, then a beat to narrate.
async function glide(page: Page, target: Locator, ms = 2000) {
  await target.evaluate((el) => el.scrollIntoView({ behavior: "smooth", block: "start" }));
  await pause(page, ms);
}

async function toTop(page: Page) {
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: "smooth" }));
  await pause(page, 800);
}

// Desktop uses the sidebar; on a phone, Build my stack and About live under More.
async function goTo(page: Page, phone: boolean, desktopLabel: string, phoneLabel: string, underMore: boolean) {
  const nav = page.getByRole("navigation", { name: "Main" });
  if (phone && underMore) {
    await nav.getByRole("button", { name: "More" }).click();
    await pause(page, 900);
    await page.getByRole("link", { name: phoneLabel }).filter({ visible: true }).click();
  } else {
    await nav.getByRole("link", { name: phone ? phoneLabel : desktopLabel }).click();
  }
}

async function askAri(page: Page): Promise<string> {
  const heading = page.getByRole("heading", { level: 3, name: /^(Ari's take|Backup answer \(Ari is unavailable right now\)|Quick summary)$/ });
  await expect(heading).toBeVisible({ timeout: 30_000 });
  return (await heading.textContent()) ?? "";
}

for (const d of DEVICES) {
  test(`demo walkthrough (${d.name}, ${d.viewport.width}x${d.viewport.height})`, async ({ browser }) => {
    const email = process.env.E2E_CLERK_USER_EMAIL;
    expect(email, "E2E_CLERK_USER_EMAIL must be set (the smoke user signs in for Ask Ari)").toBeTruthy();

    const context = await browser.newContext({
      viewport: d.viewport,
      recordVideo: { dir: TEMP_VIDEO_DIR, size: d.viewport },
      ...(d.phone ? { isMobile: true, hasTouch: true } : {}),
    });
    const page = await context.newPage();

    // 1. Landing
    await page.goto("/");
    await pause(page, 2500);

    // 2. Explore programs
    await page.getByRole("link", { name: "Explore programs" }).click();
    await page.waitForURL(/\/programs$/);
    await pause(page);

    // 3. Pick the demo trio
    for (const name of TRIO) {
      const box = page.getByRole("checkbox", { name: `Compare ${name}` });
      await box.evaluate((el) => el.closest("article")?.scrollIntoView({ behavior: "smooth", block: "center" }));
      await pause(page, 1000);
      await box.check();
      await pause(page, 900);
    }
    await pause(page);

    // 4. Compare
    await page.getByRole("link", { name: /^Compare →/ }).click();
    await page.waitForURL(/\/compare\?ids=/);
    await pause(page, 2500);

    // 5. Path Builder
    await glide(page, page.getByRole("heading", { name: "Path Builder" }), 3000);
    await page.mouse.wheel(0, d.phone ? 500 : 300);
    await pause(page, 2500);

    // 6. Sign in as the smoke user (Clerk test sign-in), then back to the same comparison
    await clerk.signIn({ page, emailAddress: email! });
    await page.reload();
    await pause(page);

    // 7. Ask Ari with three answers
    await glide(page, page.getByRole("heading", { name: "Ask Ari", level: 2 }));
    for (const answer of ["Yes, this month", "Only a short while", "About 20 to 30"]) {
      await page.getByText(answer, { exact: true }).filter({ visible: true }).click();
      await pause(page, 1000);
    }
    await page.getByRole("button", { name: "Ask Ari" }).click();
    let result = await askAri(page);
    let attempts = 1;
    if (result === BACKUP) {
      await page.getByRole("button", { name: "Ask Ari again" }).click();
      result = await askAri(page);
      attempts = 2;
    }
    console.log(`[demo] ${d.name}: Ari answered with "${result}" after ${attempts} ask(s)`);
    await glide(page, page.getByRole("heading", { level: 3, name: result }), 3000);
    await glide(page, page.getByRole("heading", { name: "What fits your answers" }), 3000);

    // 8. Build my stack: CashOut Crew from Month 1, then Peer Support from Month 3
    await goTo(page, d.phone, "Build my stack", "Build my stack", true);
    await page.waitForURL(/\/stack$/);
    await pause(page);
    const first = page.getByRole("group", { name: "First program" });
    const second = page.getByRole("group", { name: "Second program (takes over)" });
    await first.getByLabel("Program").selectOption({ label: "CashOut Crew" });
    await pause(page, 900);
    await first.getByLabel(/Start month/).selectOption({ label: "Month 1" });
    await pause(page, 900);
    await second.getByLabel("Program").selectOption({ label: "Peer Support Specialist Scholarship" });
    await pause(page, 900);
    await second.getByLabel(/Start month/).selectOption({ label: "Month 3" });
    await pause(page, 900);
    await glide(page, page.getByRole("heading", { level: 2, name: /^Your first year/ }), 3000);

    // 9. Routes: all three tabs
    await toTop(page);
    await goTo(page, d.phone, "Sample routes", "Routes", false);
    await page.waitForURL(/\/routes$/);
    await pause(page);
    const tabs = page.getByRole("tab");
    for (let i = 0; i < 3; i++) {
      // Static page: retry until React has hydrated and the click really switches the tab.
      await expect(async () => {
        await tabs.nth(i).click();
        await expect(tabs.nth(i)).toHaveAttribute("aria-selected", "true", { timeout: 500 });
      }).toPass();
      await pause(page, 1200);
      await glide(page, page.getByRole("tabpanel").getByRole("region", { name: "Key moments" }), 2000);
      await toTop(page);
    }

    // 10. About
    await goTo(page, d.phone, "About", "About", true);
    await page.waitForURL(/\/about$/);
    await pause(page, 2500);
    await page.mouse.wheel(0, 600);
    await pause(page, 2500);

    const video = page.video()!;
    await context.close();
    await video.saveAs(`${OUT_DIR}/${d.file}`);
    console.log(`[demo] saved ${OUT_DIR}/${d.file}`);
  });
}

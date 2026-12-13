import { expect, test } from "@playwright/test";
import { clerk } from "@clerk/testing/playwright";
import { gotoWithClerkRetry, reloadWithClerkRetry, withClerkRetry } from "./helpers/clerkRetry";

// The voice off switch. Opt-in: run against a build made with VOICE_ARI_DISABLED=1 and set VOICE_OFF_BUILD=1 for the run.
// Skipped otherwise, so the normal smoke never needs a special build. No real model or ElevenLabs call (both are stubbed).
const offBuild = process.env.VOICE_OFF_BUILD === "1";
const email = process.env.E2E_CLERK_USER_EMAIL;

test.describe("VOICE_ARI_DISABLED=1", () => {
  test.skip(!offBuild, "Opt-in: needs a build with VOICE_ARI_DISABLED=1 and VOICE_OFF_BUILD=1");

  test("the route answers 404 off", async ({ request }) => {
    const res = await request.post("/api/ari-voice", { data: { text: "Opening Compare for you.", voice: "savvy" } });
    expect(res.status()).toBe(404);
    expect(await res.json()).toEqual({ kind: "off" });
  });

  test("no picker, no Mute, and nothing is spoken even with a saved voice; the caption still shows", async ({ page }) => {
    test.skip(!email, "E2E_CLERK_USER_EMAIL not set");
    test.setTimeout(120_000);
    await page.addInitScript(() => {
      localStorage.setItem("reroute.ariVoice.v1", "savvy");
      const v = { spoken: [] as string[] };
      (window as unknown as { __voice: typeof v }).__voice = v;
      Object.defineProperty(window, "speechSynthesis", { value: { speak: (u: { text: string }) => v.spoken.push(u.text), cancel: () => {}, getVoices: () => [] }, configurable: true });
    });
    let voicePosts = 0;
    await page.route("**/api/ari-voice", (r) => {
      voicePosts += 1;
      return r.fulfill({ status: 404, contentType: "application/json", body: '{"kind":"off"}' });
    });
    await page.route("**/api/copilot", (r) => r.fulfill({ contentType: "application/json", body: JSON.stringify({ kind: "ok", reply: "Opening Compare for you.", action: null, offer: null, source: "model" }) }));
    await gotoWithClerkRetry(page, "/programs");
    await withClerkRetry(() => clerk.signIn({ page, emailAddress: email! }), page);
    await reloadWithClerkRetry(page);
    await page.locator("button.ari-copilot-spark").click();
    const sheet = page.getByRole("dialog", { name: "Ari Copilot" });
    await sheet.getByRole("textbox").fill("open compare");
    await sheet.getByRole("textbox").press("Enter");
    await expect(sheet.locator("[data-copilot-reply]")).toHaveText("Opening Compare for you.");
    await expect(sheet.getByLabel("Ari's voice")).toHaveCount(0);
    await expect(sheet.getByRole("button", { name: "Mute Ari" })).toHaveCount(0);
    await page.waitForTimeout(300);
    expect(voicePosts).toBe(0);
    expect(await page.evaluate(() => (window as unknown as { __voice: { spoken: string[] } }).__voice.spoken)).toHaveLength(0);
  });
});

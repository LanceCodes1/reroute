/* eslint-disable @typescript-eslint/no-explicit-any -- the fake browser audio, speech and mic objects are untyped on purpose */
import { devices, expect, test, type Page, type Route } from "@playwright/test";
import { clerk } from "@clerk/testing/playwright";
import { gotoWithClerkRetry, reloadWithClerkRetry, withClerkRetry } from "./helpers/clerkRetry";

// a-ios-voice (Lance, Dec 14): Ari's voice was silent on an iPhone (Safari, Zion). WebKit with an iPhone profile.
// NO real ElevenLabs and NO real model: /api/copilot and /api/ari-voice are stand-ins in the browser; audio playback, the
// browser's voice, iOS's audio session and the mic are fakes that only record (with the event they ran inside).
test.use({ ...devices["iPhone 15"], browserName: "webkit" });

const email = process.env.E2E_CLERK_USER_EMAIL;
const requireAri = process.env.SMOKE_REQUIRE_ARI === "1";
const REPLY = "Opening Compare for you.";
const BLOCKED = "Sound is blocked on this device. Check the silent switch.";

const spark = (page: Page) => page.locator("button.ari-copilot-spark");
const bubble = (page: Page) => page.getByRole("dialog", { name: "Ari Copilot" });
const box = (page: Page) => bubble(page).getByRole("textbox", { name: "Tell Ari what you want" });

type Log = { t: number; what: string; event: string | null; detail?: string };
const log = (page: Page) => page.evaluate(() => (window as any).__log as Log[]);

// The fakes. playMode: "ok" | "reject" (for real clips; the silent unlock clip always plays). speakMode: "ok" | "error".
const FAKES = () => {
  const w = window as any;
  const L: Log[] = (w.__log = []);
  const note = (what: string, detail?: string) => L.push({ t: performance.now(), what, event: (window as any).event?.type ?? null, detail });
  w.__modes = { play: "ok", speak: "ok" };
  HTMLMediaElement.prototype.play = function () {
    const silent = this.src.startsWith("data:");
    note(silent ? "unlock" : "play", silent ? undefined : `session=${(navigator as any).audioSession?.type}`);
    if (!silent && w.__modes.play === "reject") return Promise.reject(new DOMException("blocked", "NotAllowedError"));
    return Promise.resolve();
  };
  HTMLMediaElement.prototype.pause = function () {};
  const synth = {
    speaking: false,
    pending: false,
    paused: false,
    getVoices: () => [],
    cancel: () => {},
    speak: (u: any) => {
      note(u.volume === 0 ? "prime" : "speak", u.text);
      if (u.volume === 0) return;
      setTimeout(() => (w.__modes.speak === "error" ? u.onerror?.({ error: "not-allowed" }) : u.onstart?.()), 10);
    },
  };
  Object.defineProperty(window, "speechSynthesis", { value: synth, configurable: true });
  Object.defineProperty(navigator, "audioSession", { value: { type: "play-and-record" }, configurable: true });
  class Rec {
    onstart: any = null;
    onresult: any = null;
    onerror: any = null;
    onend: any = null;
    lang = "";
    continuous = false;
    interimResults = false;
    maxAlternatives = 1;
    constructor() {
      w.__rec = this;
    }
    start() {
      setTimeout(() => this.onstart?.(), 0);
    }
    stop() {
      // A real recogniser ends a moment after stop(); Ari must not talk before it has.
      setTimeout(() => {
        this.onresult?.({ resultIndex: 0, results: [Object.assign([{ transcript: "open compare" }], { isFinal: true })] });
        note("rec-end");
        this.onend?.();
      }, 150);
    }
    abort() {
      setTimeout(() => this.onend?.(), 0);
    }
  }
  w.SpeechRecognition = Rec;
  w.webkitSpeechRecognition = Rec;
};

// WebKit: a visit can be cut short by Clerk's own handshake redirect to the same address; the page it lands on is the same.
async function landed(page: Page, nav: Promise<unknown>) {
  await nav.catch(async (e: Error) => {
    if (!/interrupted by another navigation/.test(e.message)) throw e;
    await page.waitForLoadState("load");
  });
}

async function setUp(page: Page, modes: { play?: "ok" | "reject"; speak?: "ok" | "error" } = {}) {
  if (!email) {
    expect(requireAri, "SMOKE_REQUIRE_ARI=1 but E2E_CLERK_USER_EMAIL is not set").toBe(false);
    test.skip(true, "E2E_CLERK_USER_EMAIL not set; signed-in iPhone voice test skipped");
  }
  test.setTimeout(Math.max(test.info().timeout, 120_000));
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.addInitScript(() => localStorage.setItem("reroute.ariVoice.v1", "zion"));
  await page.addInitScript(FAKES);
  await page.addInitScript((m) => Object.assign((window as any).__modes ?? {}, m), modes);
  // The stand-ins. Any voice request not answered here fails and never reaches the real route (or ElevenLabs).
  await page.route("**/api/copilot", (route: Route) =>
    route.fulfill({ contentType: "application/json", body: JSON.stringify({ kind: "ok", reply: REPLY, action: null, offer: null, source: "model", voice: { text: REPLY, exp: Date.now() + 600_000, sig: "stub" } }) }),
  );
  await page.route("**/api/ari-voice", (route: Route) => route.fulfill({ status: 200, contentType: "audio/mpeg", body: Buffer.from([0xff, 0xf3, 0x44, 0xc4]) }));
  await landed(page, gotoWithClerkRetry(page, "/programs"));
  await withClerkRetry(() => clerk.signIn({ page, emailAddress: email! }), page);
  await landed(page, reloadWithClerkRetry(page));
  await page.locator("h1").filter({ visible: true }).first().waitFor();
  await spark(page).tap();
  await expect(box(page)).toBeVisible();
  await expect(bubble(page).getByLabel("Ari's voice")).toHaveValue("zion");
}

test.beforeEach(({ browserName }) => expect(browserName).toBe("webkit"));

test("the Send tap unlocks the shared player and primes the browser voice in the same tap; the reply plays on the speaker route", async ({ page }) => {
  await setUp(page);
  await box(page).fill("open compare");
  await bubble(page).getByRole("button", { name: "Send" }).tap();
  await expect(bubble(page).locator("[data-copilot-reply]")).toHaveText(REPLY);
  await expect.poll(async () => (await log(page)).filter((l) => l.what === "play").length).toBe(1);
  const L = await log(page);
  const tapEvents = ["click", "touchend"];
  expect(L.find((l) => l.what === "unlock" && tapEvents.includes(l.event ?? ""))).toBeTruthy();
  expect(L.find((l) => l.what === "prime" && tapEvents.includes(l.event ?? ""))).toBeTruthy();
  expect(L.find((l) => l.what === "play")!.detail).toBe("session=playback");
  expect(L.filter((l) => l.what === "speak")).toHaveLength(0);
  await expect(bubble(page).getByText(BLOCKED)).toHaveCount(0);
});

test("after the mic: the check unlocks sound, and Ari only plays once the mic has fully stopped (300 ms after it ends)", async ({ page }) => {
  await setUp(page);
  await bubble(page).getByRole("button", { name: "Talk to Ari" }).tap();
  await bubble(page).getByRole("button", { name: "Stop and review" }).tap();
  await expect(box(page)).toHaveValue("open compare");
  await bubble(page).getByRole("button", { name: "Send" }).tap();
  await expect.poll(async () => (await log(page)).filter((l) => l.what === "play").length).toBe(1);
  const L = await log(page);
  const unlockOnCheck = L.findIndex((l) => l.what === "unlock");
  const end = L.find((l) => l.what === "rec-end")!;
  const play = L.find((l) => l.what === "play")!;
  expect(unlockOnCheck).toBeGreaterThanOrEqual(0);
  expect(L[unlockOnCheck].t).toBeLessThan(end.t); // the check tap itself unlocked, before the mic ended
  expect(play.t - end.t).toBeGreaterThanOrEqual(300);
  expect(play.detail).toBe("session=playback");
});

test("a play() error goes straight to the browser's voice, which speaks the reply; no blocked line", async ({ page }) => {
  await setUp(page, { play: "reject" });
  await box(page).fill("open compare");
  await bubble(page).getByRole("button", { name: "Send" }).tap();
  await expect.poll(async () => (await log(page)).filter((l) => l.what === "speak").map((l) => l.detail)).toEqual([REPLY]);
  await page.waitForTimeout(500);
  await expect(bubble(page).getByText(BLOCKED)).toHaveCount(0);
});

test("both fail: one caption line says why, so Ari is never silent without a reason", async ({ page }) => {
  await setUp(page, { play: "reject", speak: "error" });
  await box(page).fill("open compare");
  await bubble(page).getByRole("button", { name: "Send" }).tap();
  await expect(bubble(page).getByText(BLOCKED, { exact: true })).toBeVisible();
  await expect(bubble(page).getByText(BLOCKED, { exact: true })).toHaveCount(1);
  await expect(bubble(page).locator("[data-copilot-reply]")).toHaveText(REPLY); // the caption still shows
});

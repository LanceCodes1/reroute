import { expect, test, type Page, type Route } from "@playwright/test";
import { clerk } from "@clerk/testing/playwright";
import { gotoWithClerkRetry, reloadWithClerkRetry, withClerkRetry } from "./helpers/clerkRetry";

// Ari talks back (Phase 3, Lance Dec 13). NO real ElevenLabs and NO real model: /api/copilot and /api/ari-voice are both
// answered by stand-ins in the browser, and audio playback and the browser's own voice are fakes that only record.
const email = process.env.E2E_CLERK_USER_EMAIL;
const requireAri = process.env.SMOKE_REQUIRE_ARI === "1";
const SIZES = [
  { name: "390", width: 390, height: 844 },
  { name: "1280", width: 1280, height: 800 },
] as const;
const THEMES = ["light", "dark"] as const;
const REPLY = "Opening Compare for you.";

const spark = (page: Page) => page.locator("button.ari-copilot-spark");
const bubble = (page: Page) => page.getByRole("dialog", { name: "Ari Copilot" });
const picker = (page: Page) => bubble(page).getByLabel("Ari's voice");
const mute = (page: Page) => bubble(page).getByRole("button", { name: "Mute Ari" });

type Rec = { played: string[]; paused: number; spoken: string[]; cancelled: number };
const rec = (page: Page) => page.evaluate(() => (window as unknown as { __voice: Rec }).__voice);

// Fake sound: playing, pausing and the browser's voice only record what would have been said.
async function fakeSound(page: Page) {
  await page.addInitScript(() => {
    const v = { played: [] as string[], paused: 0, spoken: [] as string[], cancelled: 0 };
    (window as unknown as { __voice: typeof v }).__voice = v;
    HTMLMediaElement.prototype.play = function () {
      if (!this.src.startsWith("data:")) v.played.push(this.src); // the silent unlock clip is not speech
      return Promise.resolve();
    };
    HTMLMediaElement.prototype.pause = function () {
      v.paused += 1;
    };
    // a-ios-voice (Dec 14): like a real browser, the fake starts each utterance (fires onstart); the silent volume-0
    // primer that a sending tap speaks is not speech, the same way the silent unlock clip is not.
    const synth = {
      speak: (u: { text: string; volume: number; onstart?: (() => void) | null }) => {
        if (u.volume === 0) return;
        v.spoken.push(u.text);
        setTimeout(() => u.onstart?.(), 0);
      },
      cancel: () => (v.cancelled += 1),
      getVoices: () => [],
      speaking: false,
      pending: false,
      paused: false,
    };
    Object.defineProperty(window, "speechSynthesis", { value: synth, configurable: true });
  });
}

async function signedIn(page: Page, theme: (typeof THEMES)[number], motion: "reduce" | "no-preference" = "reduce", voice?: string) {
  if (!email) {
    expect(requireAri, "SMOKE_REQUIRE_ARI=1 but E2E_CLERK_USER_EMAIL is not set").toBe(false);
    test.skip(true, "E2E_CLERK_USER_EMAIL not set; signed-in Ari voice test skipped");
  }
  test.setTimeout(Math.max(test.info().timeout, 120_000));
  await page.emulateMedia({ reducedMotion: motion });
  await page.addInitScript(
    ([t, v]) => {
      localStorage.setItem("reroute.theme", t as string);
      if (v) localStorage.setItem("reroute.ariVoice.v1", v as string);
    },
    [theme, voice ?? null],
  );
  await fakeSound(page);
  // Safety net: any voice request a test didn't stub fails here and never reaches the real route (or ElevenLabs).
  await page.route("**/api/ari-voice", (route) => route.abort());
  await gotoWithClerkRetry(page, "/programs");
  await withClerkRetry(() => clerk.signIn({ page, emailAddress: email! }), page);
  await reloadWithClerkRetry(page);
  await page.locator("h1").filter({ visible: true }).first().waitFor();
}

// The stand-in for /api/copilot. Like the real route it sends a voice token for the words Ari will say (`spoken`, or the
// reply itself); `token: false` sends none. The token is only compared in the browser here: /api/ari-voice is stubbed too.
type CopilotAnswer = { reply: string; spoken?: string; token?: boolean; action?: unknown };
async function stubCopilot(page: Page, answer: string | CopilotAnswer | (() => CopilotAnswer)) {
  await page.route("**/api/copilot", (route: Route) => {
    const a = typeof answer === "function" ? answer() : typeof answer === "string" ? { reply: answer } : answer;
    const voice = a.token === false ? undefined : { text: a.spoken ?? a.reply, exp: Date.now() + 600_000, sig: "stub" };
    return route.fulfill({ contentType: "application/json", body: JSON.stringify({ kind: "ok", reply: a.reply, action: a.action ?? null, offer: null, source: "model", voice }) });
  });
}

type VoiceAnswer = { audio: true } | { status: number; kind: string };
async function stubVoice(page: Page, answer: VoiceAnswer | (() => VoiceAnswer) = { audio: true }) {
  const posts: { text: string; voice: string; token?: { text: string } }[] = [];
  await page.route("**/api/ari-voice", async (route: Route) => {
    posts.push(route.request().postDataJSON());
    const a = typeof answer === "function" ? answer() : answer;
    if ("audio" in a) await route.fulfill({ status: 200, contentType: "audio/mpeg", body: Buffer.from([0xff, 0xf3, 0x44, 0xc4]) });
    else await route.fulfill({ status: a.status, contentType: "application/json", body: JSON.stringify({ kind: a.kind }) });
  });
  return posts;
}

async function openSheet(page: Page) {
  await expect(spark(page)).toBeVisible();
  await spark(page).click();
  await expect(bubble(page)).toBeVisible();
  await expect(bubble(page).getByRole("textbox")).toBeVisible();
}

async function ask(page: Page, words = "open compare") {
  await bubble(page).getByRole("textbox").fill(words);
  await bubble(page).getByRole("textbox").press("Enter");
  await expect(bubble(page).locator("[data-copilot-reply]")).toBeVisible();
}

for (const size of SIZES) {
  for (const theme of THEMES) {
    test(`${size.name} ${theme}: the voice picker (Off by default) and Mute sit inside the sheet, 44 px tall`, async ({ page }) => {
      await page.setViewportSize({ width: size.width, height: size.height });
      await signedIn(page, theme);
      await openSheet(page);
      await expect(picker(page)).toHaveValue("off");
      expect(await picker(page).locator("option").allTextContents()).toEqual(["Savvy", "Zion", "Trinity", "Off"]);
      await expect(mute(page)).toHaveCount(0); // nothing to mute while the voice is Off
      await picker(page).selectOption("savvy");
      await expect(mute(page)).toBeVisible();
      await expect(mute(page)).toHaveAttribute("aria-pressed", "false");
      const d = (await bubble(page).boundingBox())!;
      for (const el of [picker(page), mute(page)]) {
        const b = (await el.boundingBox())!;
        expect(b.height).toBeGreaterThanOrEqual(44);
        expect(b.x).toBeGreaterThanOrEqual(d.x);
        expect(b.x + b.width).toBeLessThanOrEqual(d.x + d.width + 0.5);
      }
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    });
  }
}

test.describe("1280: Ari talks back", () => {
  test.use({ viewport: { width: 1280, height: 800 } });

  test("Off (the default): no voice request, nothing spoken, the caption shows", async ({ page }) => {
    await signedIn(page, "light");
    await stubCopilot(page, REPLY);
    const posts = await stubVoice(page);
    await openSheet(page);
    await ask(page);
    await expect(bubble(page).locator("[data-copilot-reply]")).toHaveText(REPLY);
    await page.waitForTimeout(300);
    expect(posts).toHaveLength(0);
    expect((await rec(page)).spoken).toHaveLength(0);
  });

  test("a picked voice is remembered in this browser; the reply is spoken in it and the caption still shows", async ({ page }) => {
    await signedIn(page, "dark");
    await stubCopilot(page, REPLY);
    const posts = await stubVoice(page);
    await openSheet(page);
    await picker(page).selectOption("zion");
    await page.reload();
    await page.locator("h1").filter({ visible: true }).first().waitFor();
    await openSheet(page);
    await expect(picker(page)).toHaveValue("zion");
    await ask(page);
    await expect.poll(() => posts.length).toBe(1);
    expect(posts[0]).toMatchObject({ text: REPLY, voice: "zion", token: { text: REPLY } });
    await expect.poll(async () => (await rec(page)).played.length).toBe(1);
    expect((await rec(page)).spoken).toHaveLength(0);
    await expect(bubble(page).locator("[data-copilot-reply]")).toHaveText(REPLY);
  });

  test("no key, a failed call or today's cap: the browser's own voice says the same words", async ({ page }) => {
    await signedIn(page, "light", "reduce", "savvy");
    await stubCopilot(page, REPLY);
    const answers: VoiceAnswer[] = [{ status: 503, kind: "no_key" }, { status: 502, kind: "failed" }, { status: 429, kind: "limit" }];
    let i = 0;
    const posts = await stubVoice(page, () => answers[i++]);
    await openSheet(page);
    for (let n = 1; n <= 3; n++) {
      await ask(page, `open compare ${"please ".repeat(n)}`);
      await expect.poll(async () => (await rec(page)).spoken.length).toBe(n);
    }
    expect(posts).toHaveLength(3);
    expect((await rec(page)).spoken).toEqual([REPLY, REPLY, REPLY]);
    expect((await rec(page)).played).toHaveLength(0);
  });

  test("Ari never says digits; a long reply is spoken to its last full sentence within 200, with the full caption", async ({ page }) => {
    await signedIn(page, "light", "reduce", "trinity");
    const first = "I can open Compare with the programs you picked so you can see them side by side.";
    const long = `${first} After that you can read where people who went before you ended up, and what each one pays along the way, month by month, on the chart below it.`;
    const replies: CopilotAnswer[] = [{ reply: "It pays 18 an hour.", token: false }, { reply: long, spoken: first }];
    let i = 0;
    await stubCopilot(page, () => replies[i++]);
    const posts = await stubVoice(page);
    await openSheet(page);
    await ask(page, "how much");
    await expect(bubble(page).locator("[data-copilot-reply]")).toHaveText("It pays 18 an hour.");
    await page.waitForTimeout(300);
    expect(posts).toHaveLength(0);
    expect((await rec(page)).spoken).toHaveLength(0);
    await ask(page, "tell me more");
    await expect(bubble(page).locator("[data-copilot-reply]")).toHaveText(long);
    await expect.poll(() => posts.length).toBe(1);
    expect(posts[0].text).toBe(first);
  });

  test("Mute stops the sound now and keeps Ari quiet; closing the sheet stops it too", async ({ page }) => {
    await signedIn(page, "light", "reduce", "savvy");
    await stubCopilot(page, REPLY);
    const posts = await stubVoice(page);
    await openSheet(page);
    await ask(page);
    await expect.poll(async () => (await rec(page)).played.length).toBe(1);
    const pausedBefore = (await rec(page)).paused;
    await mute(page).click();
    await expect(mute(page)).toHaveAttribute("aria-pressed", "true");
    expect((await rec(page)).paused).toBeGreaterThan(pausedBefore);
    await ask(page, "open compare again");
    await page.waitForTimeout(300);
    expect(posts).toHaveLength(1);
    await mute(page).click();
    await expect(mute(page)).toHaveAttribute("aria-pressed", "false");
    await ask(page, "open compare once more");
    await expect.poll(() => posts.length).toBe(2);
    await expect.poll(async () => (await rec(page)).played.length).toBe(2);
    const pausedOpen = (await rec(page)).paused;
    await page.keyboard.press("Escape");
    await expect(bubble(page)).toHaveCount(0);
    expect((await rec(page)).paused).toBeGreaterThan(pausedOpen);
  });

  test("keyboard: Tab reaches the picker and Mute; Reduce Motion adds no movement", async ({ page }) => {
    await signedIn(page, "dark", "reduce", "savvy");
    await openSheet(page);
    await picker(page).focus();
    await expect(picker(page)).toBeFocused();
    await page.keyboard.press("Tab");
    await expect(mute(page)).toBeFocused();
    await page.keyboard.press("Space");
    await expect(mute(page)).toHaveAttribute("aria-pressed", "true");
    // Reduce Motion: no keyframe animation at all, and any color/outline transition is cut to the site's 0.01 ms.
    const moving = await page.evaluate(() =>
      [...document.querySelectorAll("[data-ari-voice] *, [data-ari-voice]")].flatMap((el) =>
        el
          .getAnimations()
          .filter((a) => "animationName" in a || Number(a.effect?.getTiming().duration ?? 0) > 0.01)
          .map((a) => `${el.tagName} ${(a as CSSAnimation).animationName ?? (a as CSSTransition).transitionProperty} ${a.effect?.getTiming().duration}`),
      ),
    );
    expect(moving).toEqual([]);
  });
});

test.describe("1280: Ari talks back while it drives", () => {
  test.use({ viewport: { width: 1280, height: 800 } });

  test("a reply that opens another page is still spoken there (reviewer HIGH: a page change used to cut it off)", async ({ page }) => {
    await signedIn(page, "light", "reduce", "savvy");
    const href = "/compare?ids=prog-cashout-crew,prog-night-aide";
    await stubCopilot(page, { reply: REPLY, action: { label: "Open Compare", doing: "Ari is opening Compare…", href, picks: ["prog-cashout-crew", "prog-night-aide"] } });
    const posts = await stubVoice(page);
    await openSheet(page);
    await ask(page);
    await expect(page).toHaveURL(/\/compare\?ids=/);
    await expect.poll(() => posts.length).toBe(1);
    await expect.poll(async () => (await rec(page)).played.length).toBe(1);
    await expect(bubble(page).locator("[data-copilot-reply]")).toHaveText(REPLY);
  });

  test("words with no server token (Ari's canned lines) are never sent for voicing: the browser's own voice says them", async ({ page }) => {
    await signedIn(page, "light", "reduce", "savvy");
    await stubCopilot(page, { reply: REPLY, token: false });
    const posts = await stubVoice(page);
    await openSheet(page);
    await ask(page);
    await expect.poll(async () => (await rec(page)).spoken).toEqual([REPLY]);
    expect(posts).toHaveLength(0);
  });

  test("the mic starting stops Ari's speech, so Ari never talks over the person (or hears itself)", async ({ page }) => {
    // A bare fake recogniser: start() only says it started. No real mic.
    await page.addInitScript(() => {
      class Rec {
        lang = "";
        continuous = false;
        interimResults = false;
        maxAlternatives = 1;
        onstart: (() => void) | null = null;
        onresult: ((e: unknown) => void) | null = null;
        onerror: ((e: { error: string }) => void) | null = null;
        onend: (() => void) | null = null;
        start() {
          setTimeout(() => this.onstart?.(), 0);
        }
        stop() {
          setTimeout(() => this.onend?.(), 0);
        }
        abort() {
          setTimeout(() => this.onend?.(), 0);
        }
      }
      const w = window as unknown as Record<string, unknown>;
      w.SpeechRecognition = Rec;
      w.webkitSpeechRecognition = Rec;
    });
    await signedIn(page, "light", "reduce", "savvy");
    await stubCopilot(page, REPLY);
    await stubVoice(page);
    await openSheet(page);
    await ask(page);
    await expect.poll(async () => (await rec(page)).played.length).toBe(1);
    const before = await rec(page);
    await bubble(page).getByRole("button", { name: "Talk to Ari" }).click();
    await expect(bubble(page).getByRole("button", { name: "Stop and review" })).toBeVisible();
    await expect.poll(async () => (await rec(page)).paused).toBeGreaterThan(before.paused);
    await expect.poll(async () => (await rec(page)).cancelled).toBeGreaterThan(before.cancelled);
  });
});

test("signed out: the voice route refuses before any sound is made", async ({ request }) => {
  const res = await request.post("/api/ari-voice", { data: { text: REPLY, voice: "savvy" } });
  expect([401, 404]).toContain(res.status()); // 404 only on a build with VOICE_ARI_DISABLED=1
  expect(((await res.json()) as { kind: string }).kind).toMatch(/^(signed_out|off)$/);
});

/* eslint-disable @typescript-eslint/no-explicit-any -- the fake browser speech object is untyped on purpose */
import { expect, test, type Page, type Route } from "@playwright/test";
import { clerk } from "@clerk/testing/playwright";
import { gotoWithClerkRetry, reloadWithClerkRetry, withClerkRetry } from "./helpers/clerkRetry";

// Ari Copilot Phase 2 (Lance, Dec 12): push-to-talk inside the sheet. A fake SpeechRecognition stands in for the browser's, and every
// /api/copilot request is answered by a stand-in, so there is no real mic and no real model call here.
const email = process.env.E2E_CLERK_USER_EMAIL;
const requireAri = process.env.SMOKE_REQUIRE_ARI === "1";
const DENIED = "The mic is blocked. Type instead, or allow it in your browser settings.";

const spark = (page: Page) => page.locator("button.ari-copilot-spark");
const bubble = (page: Page) => page.getByRole("dialog", { name: "Ari Copilot" });
const mic = (page: Page) => bubble(page).getByRole("button", { name: "Talk to Ari" });
const caption = (page: Page) => bubble(page).locator("[data-copilot-caption]");

// The fake recogniser. mode: ok | denied | silent. say(text, final) pushes words in; stop() delivers the last words as final, like a real one.
const FAKE = () => {
  const w = window as unknown as Record<string, any>;
  w.__mic = { starts: 0, stops: 0, aborts: 0, inst: null, mode: "ok", last: "", abortDelay: 0, startDelay: 0 };
  class Rec {
    lang = "";
    continuous = false;
    interimResults = false;
    maxAlternatives = 1;
    onstart: (() => void) | null = null;
    onresult: ((e: unknown) => void) | null = null;
    onerror: ((e: { error: string }) => void) | null = null;
    onend: (() => void) | null = null;
    constructor() {
      w.__mic.inst = this;
    }
    start() {
      w.__mic.starts++;
      w.__mic.last = "";
      if (w.__mic.mode === "denied") {
        setTimeout(() => {
          this.onerror?.({ error: "not-allowed" });
          this.onend?.();
        }, 0);
        return;
      }
      setTimeout(() => this.onstart?.(), w.__mic.startDelay);
    }
    stop() {
      w.__mic.stops++;
      setTimeout(() => {
        if (w.__mic.mode !== "silent" && w.__mic.last) this.onresult?.({ resultIndex: 0, results: [Object.assign([{ transcript: w.__mic.last }], { isFinal: true })] });
        this.onend?.();
      }, 0);
    }
    abort() {
      w.__mic.aborts++;
      setTimeout(() => {
        this.onerror?.({ error: "aborted" });
        this.onend?.();
      }, w.__mic.abortDelay);
    }
  }
  w.SpeechRecognition = Rec;
  w.webkitSpeechRecognition = Rec;
  w.__say = (text: string, final: boolean) => {
    w.__mic.last = text;
    w.__mic.inst.onresult({ resultIndex: 0, results: [Object.assign([{ transcript: text }], { isFinal: final })] });
  };
};
const counts = (page: Page) => page.evaluate(() => (window as any).__mic as { starts: number; stops: number; aborts: number });
const say = (page: Page, text: string, final = false) => page.evaluate(([t, f]) => (window as any).__say(t, f), [text, final] as [string, boolean]);

async function prepare(page: Page, theme: "light" | "dark", opts: { fake?: boolean; motion?: "reduce" | "no-preference" } = {}) {
  await page.emulateMedia({ reducedMotion: opts.motion ?? "reduce" });
  await page.addInitScript(([t]) => localStorage.setItem("reroute.theme", t as string), [theme]);
  if (opts.fake !== false) await page.addInitScript(FAKE);
}
async function signIn(page: Page, path: string) {
  if (!email) {
    expect(requireAri, "SMOKE_REQUIRE_ARI=1 but E2E_CLERK_USER_EMAIL is not set").toBe(false);
    test.skip(true, "E2E_CLERK_USER_EMAIL not set; signed-in mic test skipped");
  }
  test.setTimeout(Math.max(test.info().timeout, 120_000));
  await gotoWithClerkRetry(page, path);
  await withClerkRetry(() => clerk.signIn({ page, emailAddress: email! }), page);
  await reloadWithClerkRetry(page);
  await page.locator("h1").filter({ visible: true }).first().waitFor();
}
function stubCopilot(page: Page) {
  const posts: Record<string, unknown>[] = [];
  void page.route("**/api/copilot", async (route: Route) => {
    posts.push(route.request().postDataJSON() as Record<string, unknown>);
    await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ kind: "ok", reply: "Opening it.", action: null, offer: null, source: "model" }) });
  });
  return posts;
}
// Confirm step (Lance approved, Dec 13): tap the mic and it listens; a check (Stop and review) puts the words in the text box to edit,
// a cross (Cancel) throws them away. Nothing is ever sent by the mic itself: only Send sends.
const stopBtn = (page: Page) => bubble(page).getByRole("button", { name: "Stop and review", exact: true });
const cancelBtn = (page: Page) => bubble(page).getByRole("button", { name: "Cancel", exact: true });
const box = (page: Page) => bubble(page).getByRole("textbox", { name: "Tell Ari what you want" });
async function expectListening(page: Page) {
  await expect(stopBtn(page)).toBeVisible();
  await expect(cancelBtn(page)).toBeVisible();
  await expect(mic(page)).toHaveCount(0);
}
async function expectIdle(page: Page) {
  await expect(mic(page)).toBeVisible();
  await expect(stopBtn(page)).toHaveCount(0);
  await expect(cancelBtn(page)).toHaveCount(0);
}

const SIZES = [
  { name: "390", width: 390, height: 844 },
  { name: "1280", width: 1280, height: 800 },
] as const;

for (const size of SIZES) {
  for (const theme of ["light", "dark"] as const) {
    test.describe(`mic ${size.name} ${theme}`, () => {
      test.use({ viewport: { width: size.width, height: size.height } });

      test("signed in: tap listens with live words and two 44 px buttons; the check fills the box, editable; only Send sends", async ({ page }) => {
        const posts = stubCopilot(page);
        await prepare(page, theme);
        await signIn(page, "/programs");
        await spark(page).click();
        await expect(mic(page)).toBeVisible();
        await expect(bubble(page).getByText(/browser turns speech into text/i)).toBeVisible(); // where the audio goes
        expect((await counts(page)).starts, "opening the sheet must not touch the mic").toBe(0);

        await mic(page).click();
        await expectListening(page);
        await expect(caption(page)).toHaveText("Listening…");
        expect((await counts(page)).starts).toBe(1);
        for (const b of [stopBtn(page), cancelBtn(page)]) {
          const r = (await b.boundingBox())!;
          expect(r.width).toBeGreaterThanOrEqual(43.5);
          expect(r.height).toBeGreaterThanOrEqual(43.5);
        }
        await say(page, "put the ones I");
        await expect(caption(page)).toHaveText("put the ones I"); // live words
        await say(page, "put the ones I picked side by side");
        await expect(caption(page)).toHaveText("put the ones I picked side by side");

        await stopBtn(page).click();
        await expectIdle(page);
        await expect(box(page)).toHaveValue("put the ones I picked side by side");
        expect((await counts(page)).stops).toBe(1);
        await page.waitForTimeout(400);
        expect(posts.length, "the mic never sends by itself").toBe(0);

        // Editable: the person fixes a word, then presses Send.
        await expect(box(page)).toBeFocused();
        await page.keyboard.press("End");
        await page.keyboard.type(" please");
        await bubble(page).getByRole("button", { name: "Send", exact: true }).click();
        await expect.poll(() => posts.length).toBe(1);
        expect(posts[0]).toMatchObject({ pathname: "/programs", message: "put the ones I picked side by side please" });
      });

      test("the cross clears the words and stops listening; nothing is sent", async ({ page }) => {
        const posts = stubCopilot(page);
        await prepare(page, theme);
        await signIn(page, "/programs");
        await spark(page).click();
        await mic(page).click();
        await say(page, "words that should vanish");
        await cancelBtn(page).click();
        await expectIdle(page);
        await expect(box(page)).toHaveValue("");
        await expect(mic(page)).toBeFocused();
        await page.waitForTimeout(300);
        expect(posts.length).toBe(0);
        expect((await counts(page)).aborts).toBeGreaterThanOrEqual(1);
      });
    });
  }
}

test.describe("mic: every case on one signed-in page", () => {
  test.use({ viewport: { width: 1280, height: 800 } });

  test("keyboard, Esc is the cross, words join typed text, silent / long / denied / Reduce Motion", async ({ page }) => {
    const posts = stubCopilot(page);
    await prepare(page, "light");
    await signIn(page, "/programs");
    await spark(page).click();
    await expect(mic(page)).toBeVisible();

    // Keyboard: Enter on the mic starts and puts focus on the check; Enter on the check fills the box and returns focus to it.
    await mic(page).focus();
    await page.keyboard.press("Enter");
    await expectListening(page);
    await expect(stopBtn(page)).toBeFocused();
    await say(page, "how does stacking work");
    await page.keyboard.press("Enter");
    await expectIdle(page);
    await expect(box(page)).toHaveValue("how does stacking work");
    await expect(box(page)).toBeFocused();
    expect(posts.length).toBe(0);
    await page.keyboard.press("Enter"); // Enter in the box is Send
    await expect.poll(() => posts.length).toBe(1);
    expect(posts[0]).toMatchObject({ message: "how does stacking work" });

    // Tab order while listening: check, then cross. Space works on the cross.
    await mic(page).focus();
    await page.keyboard.press("Space");
    await expectListening(page);
    await page.keyboard.press("Tab");
    await expect(cancelBtn(page)).toBeFocused();
    await say(page, "dropped by the cross");
    await page.keyboard.press("Space");
    await expectIdle(page);
    await expect(box(page)).toHaveValue("");

    // Esc is the cross: it clears the words, stops, sends nothing and keeps the sheet open; a second Esc closes the sheet.
    await mic(page).click();
    await say(page, "this should never be sent");
    await page.keyboard.press("Escape");
    await expectIdle(page);
    await expect(box(page)).toHaveValue("");
    await expect(bubble(page)).toBeVisible();
    await page.waitForTimeout(200);
    expect(posts.length).toBe(1);
    await page.keyboard.press("Escape");
    await expect(bubble(page)).toBeHidden();
    await spark(page).click();
    await expect(mic(page)).toBeVisible();

    // Spoken words join what is already typed.
    await box(page).fill("compare");
    await mic(page).click();
    await say(page, "these two");
    await stopBtn(page).click();
    await expect(box(page)).toHaveValue("compare these two");
    await box(page).fill("");

    // Heard nothing: a short plain line, nothing in the box, nothing sent.
    await page.evaluate(() => ((window as any).__mic.mode = "silent"));
    await mic(page).click();
    await stopBtn(page).click();
    await expect(bubble(page).getByText("I didn't catch anything. Tap the mic and try again.")).toBeVisible();
    await expect(box(page)).toHaveValue("");
    expect(posts.length).toBe(1);

    // Long speech is cut at 200 characters.
    await page.evaluate(() => ((window as any).__mic.mode = "ok"));
    await mic(page).click();
    await say(page, "word ".repeat(60));
    await stopBtn(page).click();
    await expect.poll(async () => (await box(page).inputValue()).length).toBeGreaterThan(0);
    expect((await box(page).inputValue()).length).toBeLessThanOrEqual(200);
    await box(page).fill("");

    // Denied mic: the blocked line, nothing sent, and the typed box still works.
    await page.evaluate(() => ((window as any).__mic.mode = "denied"));
    await mic(page).click();
    await expect(bubble(page).getByText(DENIED)).toBeVisible();
    await expectIdle(page);
    expect(posts.length).toBe(1);
    await box(page).fill("typing still works");
    await page.keyboard.press("Enter");
    await expect.poll(() => posts.length).toBe(2);

    // Reduce Motion: no pulse while listening; with motion allowed there is one.
    await page.evaluate(() => ((window as any).__mic.mode = "ok"));
    await mic(page).click();
    await expectListening(page);
    expect(await stopBtn(page).evaluate((el) => getComputedStyle(el).animationName)).toBe("none");
    await page.emulateMedia({ reducedMotion: "no-preference" });
    expect(await stopBtn(page).evaluate((el) => getComputedStyle(el).animationName)).not.toBe("none");
    await page.keyboard.press("Escape");
  });
});

test.describe("mic: pauses and appending", () => {
  test.use({ viewport: { width: 1280, height: 800 } });

  test("short pauses keep listening; about 5 s of silence stops it; the next tap adds to the words already in the box", async ({ page }) => {
    const posts = stubCopilot(page);
    await prepare(page, "light");
    await signIn(page, "/programs");
    await spark(page).click();
    await mic(page).click();
    await expectListening(page);
    await say(page, "first part");
    await page.waitForTimeout(3500); // a short pause (longer than the old 3 s): still listening
    await expectListening(page);
    await say(page, "first part and more");
    await page.waitForTimeout(3500); // the pause starts again from the last words
    await expectListening(page);
    await expect(stopBtn(page)).toBeHidden({ timeout: 3000 }); // about 5 s of silence after the last words (3.5 s already passed)
    await expectIdle(page);
    await expect(box(page)).toHaveValue("first part and more");
    expect(posts.length, "nothing is sent").toBe(0);

    await mic(page).click();
    await say(page, "second bit");
    await stopBtn(page).click();
    await expect(box(page)).toHaveValue("first part and more second bit"); // appended, not replaced

    // Silence with no words at all: the same plain line as before, and the box is untouched.
    await mic(page).click();
    await expectListening(page);
    await expect(bubble(page).getByText("I didn't catch anything. Tap the mic and try again.")).toBeVisible({ timeout: 9000 });
    await expect(box(page)).toHaveValue("first part and more second bit");
    expect(posts.length).toBe(0);
  });
});

test.describe("mic: races", () => {
  test.use({ viewport: { width: 1280, height: 800 } });

  test("a cancelled recogniser cannot touch the next session; typing and sending while listening cancels the mic; a slow permission prompt still listens", async ({ page }) => {
    const posts = stubCopilot(page);
    await prepare(page, "dark");
    await signIn(page, "/programs");
    await spark(page).click();
    await expect(mic(page)).toBeVisible();

    // Esc, then straight back in while the old recogniser's end event is still on its way.
    await page.evaluate(() => ((window as any).__mic.abortDelay = 400));
    await mic(page).click();
    await say(page, "first session words");
    await page.keyboard.press("Escape");
    await mic(page).click();
    await expectListening(page);
    await say(page, "second session");
    await page.waitForTimeout(700); // the old session's abort and end have arrived by now
    await expectListening(page); // still listening
    await expect(box(page)).toHaveValue("");
    await stopBtn(page).click();
    await expect(box(page)).toHaveValue("second session");
    expect(posts.length, "nothing was sent").toBe(0);
    await box(page).fill("");

    // Typing a message and sending it while listening cancels the mic: the spoken words are dropped, not sent.
    await page.evaluate(() => ((window as any).__mic.abortDelay = 0));
    await mic(page).click();
    await say(page, "spoken words that should be dropped");
    await box(page).fill("typed instead");
    await page.keyboard.press("Enter");
    await expect.poll(() => posts.length).toBe(1);
    expect(posts[0]).toMatchObject({ message: "typed instead" });
    await expectIdle(page);
    await page.waitForTimeout(400);
    expect(posts.length).toBe(1);
    await expect(box(page)).not.toHaveValue(/spoken words/);

    // A slow first-time permission prompt: the buttons show at once, and words that arrive after it still land in the box.
    await page.evaluate(() => ((window as any).__mic.startDelay = 700));
    await mic(page).click();
    await expectListening(page);
    await page.waitForTimeout(900);
    await expectListening(page);
    await say(page, "after the prompt");
    await stopBtn(page).click();
    await expect(box(page)).toHaveValue("after the prompt");
    expect(posts.length).toBe(1);
  });
});

test.describe("mic: no speech support", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test("signed in without browser speech: no mic, one plain line, typing works", async ({ page }) => {
    const posts = stubCopilot(page);
    await prepare(page, "dark", { fake: false });
    await page.addInitScript(() => {
      delete (window as any).SpeechRecognition;
      delete (window as any).webkitSpeechRecognition;
    });
    await signIn(page, "/programs");
    await spark(page).click();
    await expect(bubble(page).getByRole("textbox", { name: "Tell Ari what you want" })).toBeVisible();
    await expect(mic(page)).toHaveCount(0);
    await expect(bubble(page).getByText("Voice isn't available in this browser. Type instead.")).toBeVisible();
    await bubble(page).getByRole("textbox").fill("hello");
    await page.keyboard.press("Enter");
    await expect.poll(() => posts.length).toBe(1);
  });

  test("signed out: no mic and no voice line at all", async ({ page }) => {
    await prepare(page, "light");
    await page.goto("/programs");
    await page.locator("h1").filter({ visible: true }).first().waitFor();
    await spark(page).click();
    await expect(bubble(page)).toBeVisible();
    await expect(mic(page)).toHaveCount(0);
    await expect(bubble(page).getByText(/Voice isn't available/)).toHaveCount(0);
    expect((await counts(page)).starts).toBe(0);
  });
});

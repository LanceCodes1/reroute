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
async function hold(page: Page, ms = 450) {
  const b = (await mic(page).boundingBox())!;
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
  await page.mouse.down();
  return async () => {
    await page.waitForTimeout(ms); // a real hold, so it is push-to-talk and not a tap
    await page.mouse.up();
  };
}

const SIZES = [
  { name: "390", width: 390, height: 844 },
  { name: "1280", width: 1280, height: 800 },
] as const;

for (const size of SIZES) {
  for (const theme of ["light", "dark"] as const) {
    test.describe(`mic ${size.name} ${theme}`, () => {
      test.use({ viewport: { width: size.width, height: size.height } });

      test("signed in: the mic is asked for only on tap; hold, captions follow, release sends once through the same path", async ({ page }) => {
        const posts = stubCopilot(page);
        await prepare(page, theme);
        await signIn(page, "/programs");
        await spark(page).click();
        await expect(mic(page)).toBeVisible();
        await expect(bubble(page).getByText(/browser turns speech into text/i)).toBeVisible(); // where the audio goes
        expect((await counts(page)).starts, "opening the sheet must not touch the mic").toBe(0);

        const release = await hold(page);
        await expect(mic(page)).toHaveAttribute("aria-pressed", "true");
        await expect(caption(page)).toHaveText("Listening…");
        expect((await counts(page)).starts).toBe(1);
        await say(page, "put the ones I");
        await expect(caption(page)).toHaveText("put the ones I"); // live captions
        await say(page, "put the ones I picked side by side");
        await expect(caption(page)).toHaveText("put the ones I picked side by side");
        await release();
        await expect.poll(() => posts.length).toBe(1);
        expect(posts[0]).toMatchObject({ pathname: "/programs", message: "put the ones I picked side by side" });
        expect((await counts(page)).stops).toBe(1);
        await expect(mic(page)).toHaveAttribute("aria-pressed", "false");
      });
    });
  }
}

test.describe("mic: every case on one signed-in page", () => {
  test.use({ viewport: { width: 1280, height: 800 } });

  test("tap toggles, keyboard works, Esc stops without closing, denied / silent / long / Reduce Motion", async ({ page }) => {
    const posts = stubCopilot(page);
    await prepare(page, "light");
    await signIn(page, "/programs");
    await spark(page).click();
    await expect(mic(page)).toBeVisible();

    // A quick tap listens until the next tap.
    await mic(page).click();
    await expect(mic(page)).toHaveAttribute("aria-pressed", "true");
    await say(page, "open compare");
    await mic(page).click();
    await expect.poll(() => posts.length).toBe(1);
    expect(posts[0]).toMatchObject({ message: "open compare" });
    await expect(mic(page)).toHaveAttribute("aria-pressed", "false");

    // Keyboard: Tab reaches the mic; Enter starts, Enter stops and sends; Space does the same.
    await mic(page).focus();
    await page.keyboard.press("Enter");
    await expect(mic(page)).toHaveAttribute("aria-pressed", "true");
    await say(page, "how does stacking work");
    await page.keyboard.press("Enter");
    await expect.poll(() => posts.length).toBe(2);
    await expect(mic(page)).toBeFocused();
    await page.keyboard.press("Space");
    await expect(mic(page)).toHaveAttribute("aria-pressed", "true");

    // Esc while listening stops it, sends nothing, and keeps the sheet open; a second Esc closes the sheet.
    await say(page, "this should never be sent");
    await page.keyboard.press("Escape");
    await expect(mic(page)).toHaveAttribute("aria-pressed", "false");
    await expect(bubble(page)).toBeVisible();
    await page.waitForTimeout(200);
    expect(posts.length).toBe(2);
    expect((await counts(page)).aborts).toBeGreaterThanOrEqual(1);
    await page.keyboard.press("Escape");
    await expect(bubble(page)).toBeHidden();
    await spark(page).click();
    await expect(mic(page)).toBeVisible();

    // Heard nothing: a short plain line, nothing sent.
    await page.evaluate(() => ((window as any).__mic.mode = "silent"));
    await mic(page).click();
    await mic(page).click();
    await expect(bubble(page).getByText("I didn't catch anything. Tap the mic and try again.")).toBeVisible();
    expect(posts.length).toBe(2);

    // Long speech is cut at 200 characters.
    await page.evaluate(() => ((window as any).__mic.mode = "ok"));
    await mic(page).click();
    await say(page, "word ".repeat(60));
    await mic(page).click();
    await expect.poll(() => posts.length).toBe(3);
    expect((posts[2].message as string).length).toBeLessThanOrEqual(200);

    // Denied mic: the blocked line, nothing sent, and the typed box still works.
    await page.evaluate(() => ((window as any).__mic.mode = "denied"));
    await mic(page).click();
    await expect(bubble(page).getByText(DENIED)).toBeVisible();
    expect(posts.length).toBe(3);
    await bubble(page).getByRole("textbox", { name: "Tell Ari what you want" }).fill("typing still works");
    await page.keyboard.press("Enter");
    await expect.poll(() => posts.length).toBe(4);

    // Reduce Motion: no pulse while listening; with motion allowed there is one.
    await page.evaluate(() => ((window as any).__mic.mode = "ok"));
    await mic(page).click();
    await expect(mic(page)).toHaveAttribute("aria-pressed", "true");
    expect(await mic(page).evaluate((el) => getComputedStyle(el).animationName)).toBe("none");
    await page.emulateMedia({ reducedMotion: "no-preference" });
    expect(await mic(page).evaluate((el) => getComputedStyle(el).animationName)).not.toBe("none");
    await page.keyboard.press("Escape");
  });
});

test.describe("mic: races", () => {
  test.use({ viewport: { width: 1280, height: 800 } });

  test("a cancelled recogniser cannot touch the next session; typing while listening cancels the mic; a slow permission prompt is not a release", async ({ page }) => {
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
    await expect(mic(page)).toHaveAttribute("aria-pressed", "true");
    await say(page, "second session");
    await page.waitForTimeout(700); // the old session's abort and end have arrived by now
    await expect(mic(page)).toHaveAttribute("aria-pressed", "true"); // still listening
    expect(posts.length, "nothing was sent early").toBe(0);
    await mic(page).click();
    await expect.poll(() => posts.length).toBe(1);
    expect(posts[0]).toMatchObject({ message: "second session" });
    await page.waitForTimeout(300);
    expect(posts.length, "and only once").toBe(1);

    // Typing a message while listening cancels the mic: the spoken words are not lost into a busy sender.
    await page.evaluate(() => ((window as any).__mic.abortDelay = 0));
    await mic(page).click();
    await say(page, "spoken words that should be dropped");
    await bubble(page).getByRole("textbox", { name: "Tell Ari what you want" }).fill("typed instead");
    await page.keyboard.press("Enter");
    await expect.poll(() => posts.length).toBe(2);
    expect(posts[1]).toMatchObject({ message: "typed instead" });
    await expect(mic(page)).toHaveAttribute("aria-pressed", "false");
    await page.waitForTimeout(400);
    expect(posts.length).toBe(2);

    // A slow first-time permission prompt: letting go before the mic is live is a tap, not the end of a hold.
    await page.evaluate(() => ((window as any).__mic.startDelay = 700));
    const release = await hold(page, 100);
    await release(); // released at ~100 ms, long before onstart
    await page.waitForTimeout(900);
    await expect(mic(page)).toHaveAttribute("aria-pressed", "true");
    await say(page, "after the prompt");
    await mic(page).click();
    await expect.poll(() => posts.length).toBe(3);
    expect(posts[2]).toMatchObject({ message: "after the prompt" });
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

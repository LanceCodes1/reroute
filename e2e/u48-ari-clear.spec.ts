import { expect, test, type Page, type Route } from "@playwright/test";
import { ariModesSeen, openAriSignedIn, recordAriModes } from "./helpers/ariSignedIn";

// U48: Ask Ari, clear. Signed out: two cards (sign in to ask; or the 3 questions for a quick summary) and no typing box,
// because a signed-out note never reaches Ari. Signed in: the typing box first. No model call: signed out gets the quick
// summary, and every signed-in ask here is blocked in the browser. Visible-only matches (the shell can hold a hidden copy).
const IDS = "prog-cashout-crew,prog-night-aide,prog-peer-support";
const ARI = `/ari?ids=${IDS}`;
const SIGN_IN_TITLE = "Sign in to unlock Ari's full answers";
const SIGN_IN_LINE = "Ask your own question and get an answer about these programs.";
const SIGN_IN = "Sign in to ask Ari";
const QUICK_TITLE = "No account? Get a quick summary";
const QUICK = "Get my quick summary";
const NOTE_LABEL = "What do you want to ask Ari?";
const PRIVACY = "When you're signed in, your note goes to Ari (made by Anthropic) to answer you. Reroute doesn't save it.";
const EXPLAINER = "Ari is an AI explainer, not a case manager.";
const QUESTIONS = "Answer 3 quick questions (optional)";
const FIRST_Q = "Do you need money coming in this month?";

const main = (page: Page) => page.locator("main").filter({ visible: true }).filter({ has: page.locator("h1") });
const top = async (l: ReturnType<Page["locator"]>) => (await l.boundingBox())!.y;
const isAction = (route: Route) => route.request().method() === "POST" && !!route.request().headers()["next-action"];
const panel = (page: Page, mode: string) => main(page).locator(`[data-ari-mode="${mode}"]`);

for (const s of [
  { width: 390, height: 844 },
  { width: 1280, height: 800 },
]) {
  test(`signed out at ${s.width}: the sign-in card, then the quick-summary card with its 3 questions open; no typing box`, async ({ page }) => {
    await recordAriModes(page);
    await page.setViewportSize(s);
    await page.goto(ARI);
    const m = main(page);
    await panel(page, "signed-out").waitFor();

    const card1 = m.getByRole("region", { name: SIGN_IN_TITLE });
    const card2 = m.getByRole("region", { name: QUICK_TITLE });
    await expect(card1.getByText(SIGN_IN_LINE, { exact: true })).toBeVisible();
    const signIn = card1.getByRole("link", { name: SIGN_IN, exact: true });
    await expect(signIn).toHaveClass(/\bbg-action\b/);
    // It returns to this same /ari page and programs.
    const href = (await signIn.getAttribute("href"))!;
    expect(href.startsWith("/sign-in?redirect_url=")).toBe(true);
    expect(decodeURIComponent(new URL(href, "http://x").searchParams.get("redirect_url")!)).toBe(ARI);

    // Card 2: the questions are open (no click), with an outline button.
    for (const q of [FIRST_Q, "Could you go a few months earning $0 while you train?", "How many hours a week can you work?"]) {
      await expect(card2.getByRole("group", { name: q })).toBeVisible();
    }
    const quick = card2.getByRole("button", { name: QUICK, exact: true });
    await expect(quick).toBeVisible();
    await expect(quick).not.toHaveClass(/\bbg-action\b/);
    expect(await top(card1)).toBeLessThan(await top(card2));

    // No typing box, no privacy note, no "Ask Ari" button and no folded questions; the AI-explainer note stays.
    await expect(m.getByRole("textbox")).toHaveCount(0);
    await expect(m.getByText(PRIVACY)).toHaveCount(0);
    await expect(m.getByRole("button", { name: "Ask Ari", exact: true })).toHaveCount(0);
    await expect(m.getByText(QUESTIONS)).toHaveCount(0);
    await expect(m.getByText(EXPLAINER)).toBeVisible();
    await expect(m.locator("a.bg-action, button.bg-action")).toHaveCount(1);

    for (const c of [signIn, quick]) expect((await c.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    // The signed-in version never showed, not even in the server's HTML.
    expect(await ariModesSeen(page)).not.toContain("signed-in");
  });
}

test("signed out: the sign-in button glows 3 times, then rests (box-shadow only)", async ({ page }) => {
  await page.goto(ARI);
  const signIn = main(page).getByRole("link", { name: SIGN_IN, exact: true });
  await signIn.waitFor();
  const timing = await signIn.evaluate((e) =>
    e.getAnimations().map((a) => {
      const t = (a.effect as KeyframeEffect).getComputedTiming();
      const props = [...new Set((a.effect as KeyframeEffect).getKeyframes().flatMap((f) => Object.keys(f)))];
      return { iterations: t.iterations, props: props.filter((p) => !["offset", "easing", "composite", "computedOffset"].includes(p)) };
    }),
  );
  expect(timing).toEqual([{ iterations: 3, props: ["boxShadow"] }]);
});

test.describe("Reduce Motion", () => {
  test.use({ reducedMotion: "reduce" });
  test("signed out: no glow on the sign-in button", async ({ page }) => {
    await page.goto(ARI);
    const signIn = main(page).getByRole("link", { name: SIGN_IN, exact: true });
    await signIn.waitFor();
    expect(await signIn.evaluate((e) => e.getAnimations().length)).toBe(0);
  });
});

test("signed out: the quick summary uses the taps; the sign-in card stays, with the only sign-in link", async ({ page }) => {
  await page.goto(ARI);
  const m = main(page);
  await panel(page, "signed-out").waitFor();
  await m.getByRole("radio", { name: "Yes, this month" }).check({ force: true });
  await m.getByRole("button", { name: QUICK, exact: true }).click();
  await expect(page.getByRole("heading", { level: 3, name: "Quick summary", exact: true })).toBeVisible({ timeout: 20_000 });
  await expect(page.getByText(/^You said you need money coming in this month — /).filter({ visible: true })).toBeVisible();
  await expect(m.getByRole("link", { name: /sign in/i })).toHaveCount(1);
  await expect(m.getByRole("link", { name: SIGN_IN, exact: true })).toBeVisible();
});

test("while sign-in is still loading, neither version shows", async ({ page }) => {
  await recordAriModes(page);
  // Hold Clerk's script so the page sits in the loading state; then let it through.
  let release!: () => void;
  const held = new Promise<void>((r) => (release = r));
  await page.route(/clerk(\.browser)?\.js/, async (route) => {
    await held;
    await route.continue();
  });
  await page.goto(ARI, { waitUntil: "commit" }); // "load" would wait for the held script
  await panel(page, "loading").waitFor();
  await page.waitForTimeout(1_000);
  await expect(main(page).getByRole("textbox")).toHaveCount(0);
  await expect(main(page).getByRole("link", { name: SIGN_IN })).toHaveCount(0);
  await expect(main(page).getByText(EXPLAINER)).toBeVisible();
  release();
  await panel(page, "signed-out").waitFor({ timeout: 20_000 });
  expect(await ariModesSeen(page)).toEqual(["loading", "signed-out"]);
});

for (const s of [
  { width: 390, height: 844 },
  { width: 1280, height: 800 },
]) {
  // R2 part C (Lance approved "the order of the signed-in form", Dec 8): the 3 quick questions now come first and stay open, then
  // the typing box, then one Ask Ari button. Same strength: same 44 px, privacy-note, no-sign-in-card and no-flash checks.
  test(`signed in at ${s.width}: the 3 questions first (open), then the typing box, then Ask Ari; no sign-in card`, async ({ page }) => {
    await recordAriModes(page);
    await page.setViewportSize(s);
    await openAriSignedIn(page, ARI);
    const m = main(page);
    const note = m.getByRole("textbox", { name: NOTE_LABEL });
    const ask = m.getByRole("button", { name: "Ask Ari", exact: true });
    const questions = m.getByText(QUESTIONS, { exact: true });
    await expect(note).toBeVisible();
    await expect(m.getByRole("group", { name: FIRST_Q })).toBeVisible();
    expect(await top(questions)).toBeLessThan(await top(m.getByRole("group", { name: FIRST_Q })));
    expect(await top(m.getByRole("group", { name: "How many hours a week can you work?" }))).toBeLessThan(await top(note));
    expect(await top(note)).toBeLessThan(await top(ask));
    const noteBottom = (await note.boundingBox())!.y + (await note.boundingBox())!.height;
    expect((await ask.boundingBox())!.y - noteBottom).toBeLessThan(140);
    await expect(ask).toHaveClass(/\bbg-action\b/);
    await expect(m.getByRole("button", { name: "Ask Ari" })).toHaveCount(1); // one button sends both

    // The privacy note sits next to the typing box (it describes the note).
    await expect(m.getByText(PRIVACY)).toBeVisible();
    expect((await m.getByText(PRIVACY).boundingBox())!.y - noteBottom).toBeLessThan(80);
    await expect(m.getByText(EXPLAINER)).toBeVisible();
    await expect(m.getByRole("link", { name: SIGN_IN })).toHaveCount(0);
    await expect(m.getByText(QUICK_TITLE)).toHaveCount(0);

    expect((await ask.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    // After the reload that follows sign-in, the signed-out cards never showed.
    expect(await ariModesSeen(page)).not.toContain("signed-out");
  });
}

// U44's "folded answers still count", now signed in. R2 part C (Lance approved the form's order): the questions are open above the
// note and nothing folds, so the fold/unfold clicks are gone. The ask is blocked in the browser, and its body proves the answer
// and the note were sent together by the one button.
test("signed in: the answers and the note go with the one ask (request blocked, nothing reaches Ari)", async ({ page }) => {
  const bodies: string[] = [];
  await page.route("**/*", (route) => {
    if (!isAction(route)) return route.continue();
    const body = route.request().postData() ?? "";
    if (body.includes("prog-cashout-crew")) bodies.push(body); // only the Ari ask (Clerk sends its own action after sign-in)
    return route.abort("internetdisconnected");
  });
  await openAriSignedIn(page, ARI);
  const m = main(page);
  await m.getByRole("radio", { name: "Yes, this month" }).check({ force: true });
  await m.getByRole("textbox", { name: NOTE_LABEL }).fill("I need income soon.");
  await m.getByRole("button", { name: "Ask Ari", exact: true }).click();
  await expect.poll(() => bodies.length).toBe(1);
  expect(bodies[0]).toContain("this_month");
  expect(bodies[0]).toContain("I need income soon.");
});

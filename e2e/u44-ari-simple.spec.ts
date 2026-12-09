import { expect, test, type Page } from "@playwright/test";

// U44: Ari made simple. No model call (signed out gets the quick summary), no database writes, no request leaves the
// test (the other AI sites are never opened here). Visible-only matches: the shell can hold a hidden copy while hydrating.
const IDS = "prog-cashout-crew,prog-night-aide,prog-peer-support";
const ARI = `/ari?ids=${IDS}`;
const COMPARE = `/compare?ids=${IDS}`;
const INTRO = "Ari is Reroute's AI guide. Tell it your situation, and it explains the trade-offs in plain words. You decide.";
const QUESTIONS = "Answer 3 quick questions (optional)";
const EFFORT_KEY =
  "Time it takes: Light is under 20 hours a week, Medium is 20 to under 35, Heavy is 35 or more. For a program shorter than a week, its total hours decide the level.";

const main = (page: Page) => page.locator("main").filter({ visible: true }).filter({ has: page.locator("h1") });
const top = async (page: Page, l: ReturnType<Page["locator"]>) => (await l.boundingBox())!.y;
async function hydrated(page: Page) {
  await page.locator("h1").filter({ visible: true }).first().waitFor();
  await page.waitForTimeout(600);
}

// U48 (Lance approved): signed out, /ari shows two cards instead of the note box. This test keeps the U44 page checks
// (order, centering, small names, the kept notes, 44 px, no sideways scroll) on the signed-out cards. The note-box half
// (box open, Ask Ari right under it, the questions folded, the privacy note) runs signed in in u48-ari-clear.spec.ts.
for (const s of [
  { width: 390, height: 844 },
  { width: 1280, height: 800 },
]) {
  test(`/ari at ${s.width}: heading, one line, small names, then the sign-in card and the quick-summary card`, async ({ page }) => {
    await page.setViewportSize(s);
    await page.goto(ARI);
    await hydrated(page);
    const m = main(page);
    const h1 = m.getByRole("heading", { level: 1, name: "Ask Ari" });
    const intro = m.getByText(INTRO, { exact: true });
    const names = m.getByRole("listitem").filter({ hasText: "CashOut Crew" });
    const signIn = m.getByRole("link", { name: "Sign in to ask Ari", exact: true });
    const quick = m.getByRole("button", { name: "Get my quick summary", exact: true });
    await expect(signIn).toBeVisible();
    const order = [await top(page, h1), await top(page, intro), await top(page, names), await top(page, signIn), await top(page, quick)];
    expect(order).toEqual([...order].sort((a, b) => a - b));

    // Centered column, centered heading and line.
    for (const el of [h1, intro]) expect(await el.evaluate((e) => getComputedStyle(e).textAlign)).toBe("center");
    const [left, right] = await m.evaluate((e) => [getComputedStyle(e).marginLeft, getComputedStyle(e).marginRight]);
    expect(left).toBe(right);

    // Still there: the access line and the AI-explainer note. (The privacy note now sits only by the typing box.)
    await expect(m.getByText("Signed out: a quick summary. Signed in: live answers from Ari.")).toBeVisible();
    await expect(m.getByText("Ari is an AI explainer, not a case manager.")).toBeVisible();
    await expect(m.getByText(QUESTIONS)).toHaveCount(0);

    // Program names are small (14 px), tap targets 44 px+, no sideways scroll.
    expect(parseFloat(await names.evaluate((e) => getComputedStyle(e).fontSize))).toBeLessThanOrEqual(14);
    for (const control of [signIn, quick]) expect((await control.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  });
}

// U48 (Lance approved): "folded answers still count" moved to u48-ari-clear.spec.ts. Signed out the questions are no longer
// folded, so it runs signed in there, with the ask blocked and its body checked for the folded answer.

test("Ask another AI: three choices, the first selected; each opens with its own question typed in; it says it leaves Reroute", async ({ page }) => {
  await page.goto(COMPARE);
  await hydrated(page);
  const box = page.getByRole("region", { name: "Ask another AI" }).filter({ visible: true });
  await expect(box.getByText("This leaves Reroute and opens your own account. Your question will be typed in; just press send.")).toBeVisible();
  const choices = ["Explain the differences", "What should I ask each program?", "What would my first 90 days look like?"];
  for (const [i, name] of choices.entries()) {
    const radio = box.getByRole("radio", { name });
    if (i === 0) await expect(radio).toBeChecked();
    else await expect(radio).not.toBeChecked();
  }
  const claude = box.getByRole("link", { name: "Open in Claude ↗" });
  const chatgpt = box.getByRole("link", { name: "Open in ChatGPT ↗" });
  const asks = [/Explain the differences in plain words\. Don't pick one for me\./, /What should I ask each program/, /Use only the facts given here/];
  for (const [i, name] of choices.entries()) {
    await box.getByRole("radio", { name }).check();
    const question = (await box.locator("pre").textContent()) ?? "";
    expect(question.startsWith("Sample data, not real opportunities.")).toBe(true);
    expect(question).toMatch(asks[i]);
    expect(question).toContain("Don't pick one for me.");
    expect(question).not.toMatch(/prog-|%|Your situation|this month/);
    await expect(claude).toHaveAttribute("href", `https://claude.ai/new?q=${encodeURIComponent(question)}`);
    await expect(chatgpt).toHaveAttribute("href", `https://chatgpt.com/?q=${encodeURIComponent(question)}`);
  }
  await expect(box.locator("img, svg")).toHaveCount(0);
  await expect(box.getByText(/also copies the question/)).toBeVisible();
});

test("Path Builder explains Light, Medium and Heavy under the chart", async ({ page }) => {
  await page.goto(COMPARE);
  const key = main(page).getByText(EFFORT_KEY, { exact: true });
  await expect(key).toBeVisible();
  const chart = main(page).locator("svg[role=group]");
  expect((await key.boundingBox())!.y).toBeGreaterThan((await chart.boundingBox())!.y);
});

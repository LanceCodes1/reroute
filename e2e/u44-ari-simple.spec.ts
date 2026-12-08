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

for (const s of [
  { width: 390, height: 844 },
  { width: 1280, height: 800 },
]) {
  test(`/ari at ${s.width}: heading, one line, small names, the open situation box, Ask Ari right under it, then the folded questions`, async ({ page }) => {
    await page.setViewportSize(s);
    await page.goto(ARI);
    await hydrated(page);
    const m = main(page);
    const h1 = m.getByRole("heading", { level: 1, name: "Ask Ari" });
    const intro = m.getByText(INTRO, { exact: true });
    const names = m.getByRole("listitem").filter({ hasText: "CashOut Crew" });
    const note = m.getByRole("textbox", { name: "Your situation (optional)" });
    const ask = m.getByRole("button", { name: "Ask Ari", exact: true });
    const fold = m.getByText(QUESTIONS, { exact: true });
    await expect(note).toBeVisible(); // open without a click
    const order = [await top(page, h1), await top(page, intro), await top(page, names), await top(page, note), await top(page, ask), await top(page, fold)];
    expect(order).toEqual([...order].sort((a, b) => a - b));

    // Centered column, centered heading and line.
    for (const el of [h1, intro]) expect(await el.evaluate((e) => getComputedStyle(e).textAlign)).toBe("center");
    const [left, right] = await m.evaluate((e) => [getComputedStyle(e).marginLeft, getComputedStyle(e).marginRight]);
    expect(left).toBe(right);

    // Nothing but the note's own hints sits between the box and the button; the questions are folded and closed.
    const noteBottom = (await note.boundingBox())!.y + (await note.boundingBox())!.height;
    expect((await ask.boundingBox())!.y - noteBottom).toBeLessThan(140);
    await expect(m.getByRole("group", { name: "Do you need money coming in this month?" })).toBeHidden();
    await expect(m.locator("details").filter({ hasText: QUESTIONS })).not.toHaveAttribute("open", /.*/);

    // Still there: the access line, the AI-explainer note and the privacy note.
    await expect(m.getByText("Signed out: a quick summary. Signed in: live answers from Ari.")).toBeVisible();
    await expect(m.getByText("Ari is an AI explainer, not a case manager.")).toBeVisible();
    await expect(m.getByText("When you're signed in, your note goes to Ari (made by Anthropic) to answer you. Reroute doesn't save it.")).toBeVisible();

    // Program names are small (14 px), tap targets 44 px+, no sideways scroll.
    expect(parseFloat(await names.evaluate((e) => getComputedStyle(e).fontSize))).toBeLessThanOrEqual(14);
    for (const control of [ask, fold]) expect((await control.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  });
}

test("folded answers still count: answered, folded again, the quick summary uses them", async ({ page }) => {
  await page.goto(ARI);
  await hydrated(page);
  const m = main(page);
  await m.getByText(QUESTIONS, { exact: true }).click();
  await m.getByRole("radio", { name: "Yes, this month" }).check({ force: true });
  await m.getByText(QUESTIONS, { exact: true }).click(); // fold it again
  await expect(m.getByRole("radio", { name: "Yes, this month" })).toBeHidden();
  await m.getByRole("button", { name: "Ask Ari", exact: true }).click();
  await expect(page.getByRole("heading", { level: 3, name: "Quick summary", exact: true })).toBeVisible({ timeout: 20_000 });
  await expect(page.getByText(/^You said you need money coming in this month — /).filter({ visible: true })).toBeVisible();
});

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

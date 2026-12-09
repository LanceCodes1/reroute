import { expect, test, type BrowserContext, type Page } from "@playwright/test";

// C5 "Ask another AI": the button copies the server-built question and opens the other site in a new tab.
// claude.ai and chatgpt.com are answered by a local stub, so no request leaves the test.
// U44 (Lance approved, wording and links): "Open in Claude ↗" / "Open in ChatGPT ↗" type the question in through ?q=
// (encoded), and the click still copies it as the backup. Same checks, plus the question in the link must be exact.
const TRIO = "/compare?ids=prog-cashout-crew,prog-night-aide,prog-peer-support";
const OUTSIDE = /^https:\/\/(claude\.ai|chatgpt\.com)\//;

test.use({ permissions: ["clipboard-read", "clipboard-write"] });

async function stubOutside(context: BrowserContext) {
  await context.route(OUTSIDE, (route) => route.fulfill({ status: 200, contentType: "text/html", body: "<p>stub</p>" }));
}

// The copy needs React; retry the click until the page is interactive and the status shows. Returns the new tab's URL.
async function clickAndOpen(page: Page, context: BrowserContext, label: string, done: RegExp): Promise<string> {
  let url = "";
  await expect(async () => {
    const opened = context.waitForEvent("page");
    await page.getByRole("link", { name: label }).click();
    const tab = await opened;
    await tab.waitForLoadState();
    url = tab.url();
    await tab.close();
    await expect(page.getByText(done).filter({ visible: true })).toBeVisible({ timeout: 1000 });
  }).toPass({ timeout: 20_000 });
  return url;
}

for (const [label, site, url] of [
  ["Open in Claude ↗", "Claude", "https://claude.ai/new?q="],
  ["Open in ChatGPT ↗", "ChatGPT", "https://chatgpt.com/?q="],
] as const) {
  test(`ask outside: ${label} copies the question and opens ${url}<question> in a new tab`, async ({ page, context }) => {
    await stubOutside(context);
    await page.goto(TRIO);
    const box = page.getByRole("region", { name: "Ask another AI" });
    await expect(box).toBeVisible();
    const question = (await box.locator("pre").textContent()) ?? "";
    expect(question.startsWith("Sample data, not real opportunities.")).toBe(true);

    const opened = await clickAndOpen(page, context, label, new RegExp(`^Copied too\\. If ${site} didn't fill it in, paste it there\\.$`));
    // The browser may re-encode characters such as ' in the address, so compare the decoded question exactly.
    expect(opened.startsWith(url)).toBe(true);
    expect(new URL(opened).searchParams.get("q")).toBe(question);

    const copied = await page.evaluate(() => navigator.clipboard.readText());
    expect(copied).toBe(question);
    expect(copied).not.toMatch(/prog-|%/);
  });
}

test("ask outside: if copying fails, the question shows in a text area to copy by hand", async ({ page, context }) => {
  await stubOutside(context);
  await context.addInitScript(() => {
    Object.defineProperty(navigator, "clipboard", { value: { writeText: () => Promise.reject(new Error("blocked")) } });
  });
  await page.goto(TRIO);
  const box = page.getByRole("region", { name: "Ask another AI" });
  const question = (await box.locator("pre").textContent()) ?? "";
  await clickAndOpen(page, context, "Open in Claude ↗", /^Copying didn't work here\./);
  await expect(box.getByRole("textbox")).toHaveValue(question);
});

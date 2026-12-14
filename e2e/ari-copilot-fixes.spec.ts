import { expect, test, type Page, type Route } from "@playwright/test";
import { clerk } from "@clerk/testing/playwright";
import { gotoWithClerkRetry, reloadWithClerkRetry, withClerkRetry } from "./helpers/clerkRetry";

// Mic fixes (Lance, Dec 14): the text box is a textarea that grows to about 4 lines, and the sheet closes (and forgets its reply) when the
// person changes page themselves; when Ari moves them, it stays. Stand-in for /api/copilot; no real model.
const email = process.env.E2E_CLERK_USER_EMAIL;
const requireAri = process.env.SMOKE_REQUIRE_ARI === "1";
const spark = (page: Page) => page.locator("button.ari-copilot-spark");
const bubble = (page: Page) => page.getByRole("dialog", { name: "Ari Copilot" });
const box = (page: Page) => bubble(page).getByRole("textbox", { name: "Tell Ari what you want" });

async function signIn(page: Page, to: string) {
  if (!email) {
    expect(requireAri, "SMOKE_REQUIRE_ARI=1 but E2E_CLERK_USER_EMAIL is not set").toBe(false);
    test.skip(true, "E2E_CLERK_USER_EMAIL not set; signed-in test skipped");
  }
  test.setTimeout(Math.max(test.info().timeout, 120_000));
  await gotoWithClerkRetry(page, to);
  await withClerkRetry(() => clerk.signIn({ page, emailAddress: email! }), page);
  await reloadWithClerkRetry(page);
  await page.locator("h1").filter({ visible: true }).first().waitFor();
}
function stub(page: Page, reply: string) {
  const posts: Record<string, unknown>[] = [];
  void page.route("**/api/copilot", async (route: Route) => {
    posts.push(route.request().postDataJSON() as Record<string, unknown>);
    await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ kind: "ok", reply, action: null, offer: null, source: "model" }) });
  });
  return posts;
}

test.describe("text box and page changes", () => {
  test.use({ viewport: { width: 1280, height: 800 } });

  test("the box is a textarea that grows to about 4 lines then scrolls, shrinks after Send; Enter sends, Shift+Enter adds a line", async ({ page }) => {
    const posts = stub(page, "Ok.");
    await page.emulateMedia({ reducedMotion: "reduce" });
    await signIn(page, "/programs");
    await spark(page).click();
    await expect(box(page)).toBeVisible();
    expect(await box(page).evaluate((el) => el.tagName)).toBe("TEXTAREA");
    const h = async () => (await box(page).boundingBox())!.height;
    const one = await h();

    await box(page).fill("line one");
    await page.keyboard.press("Shift+Enter");
    await page.keyboard.type("line two");
    expect(posts.length, "Shift+Enter does not send").toBe(0);
    await expect(box(page)).toHaveValue("line one\nline two");
    const two = await h();
    expect(two, "two lines are taller than one").toBeGreaterThan(one + 12);

    await box(page).fill(["a", "b", "c", "d", "e", "f", "g", "h"].join("\n"));
    const many = await h();
    expect(many, "capped at about 4 lines").toBeLessThanOrEqual(one + 3 * 24 + 8);
    expect(many).toBeGreaterThan(two);
    expect(await box(page).evaluate((el) => el.scrollHeight > el.clientHeight), "then it scrolls").toBe(true);

    await box(page).fill("one question");
    await page.keyboard.press("Enter");
    await expect.poll(() => posts.length).toBe(1);
    expect(posts[0]).toMatchObject({ message: "one question" });
    await expect(box(page)).toHaveValue("");
    expect(Math.abs((await h()) - one), "back to one line").toBeLessThanOrEqual(1);
  });

  test("moving to another page yourself closes the sheet and clears the old reply; it never shows on a page it wasn't about", async ({ page }) => {
    stub(page, "This is Browse. Pick two programs to compare.");
    await page.emulateMedia({ reducedMotion: "reduce" });
    await signIn(page, "/programs");
    await spark(page).click();
    await box(page).fill("what am I looking at");
    await page.keyboard.press("Enter");
    await expect(bubble(page).getByText("This is Browse.")).toBeVisible();

    await page.getByRole("link", { name: "Sample routes" }).filter({ visible: true }).first().click();
    await page.waitForURL(/\/routes/);
    await expect(bubble(page)).toBeHidden();
    await spark(page).click();
    await expect(bubble(page)).toBeVisible();
    await expect(bubble(page).getByText("This is Browse.")).toHaveCount(0);
    await expect(bubble(page).getByRole("list", { name: "Things you can ask" })).toBeVisible(); // a fresh sheet
  });
});

import type { Page, Response } from "@playwright/test";
import { isClerkRateLimitError, isClerkRateLimited, retryAfterMs } from "../../src/lib/clerkRateLimit";

// Clerk Development can answer a page load with its own rate-limit JSON ("too_many_requests") instead of our page, when many
// tests hit it in the same minute. Wait for its Retry-After (or 10 s, at most 30 s) and try once more. Lance approved, Dec 7.

async function bodyText(page: Page): Promise<string> {
  return (await page.locator("body").innerText({ timeout: 5_000 }).catch(() => "")) ?? ""; // innerText: no script text
}

// page.goto, retried once if the body is Clerk's rate-limit answer.
export async function gotoWithClerkRetry(page: Page, url: string): Promise<Response | null> {
  const first = await page.goto(url);
  if (!isClerkRateLimited(await bodyText(page))) return first;
  const wait = retryAfterMs(first?.headers()["retry-after"]);
  console.log(`[e2e] Clerk rate limit on ${new URL(page.url()).pathname}; waiting ${wait / 1000} s, then one retry`);
  await page.waitForTimeout(wait);
  return page.goto(url);
}

// page.reload, retried the same way.
export async function reloadWithClerkRetry(page: Page): Promise<Response | null> {
  return gotoWithClerkRetry(page, page.url());
}

// Any Clerk step (for example the testing helper's sign-in) that fails on Clerk's rate limit: wait 10 s, run it once more.
// Each step retries at most once; the Ari test has three such steps, so its worst case is 30 + 10 + 30 s of waiting.
export async function withClerkRetry<T>(step: () => Promise<T>, page: Page): Promise<T> {
  try {
    return await step();
  } catch (err) {
    if (!isClerkRateLimitError(err)) throw err;
    const wait = retryAfterMs(undefined);
    console.log(`[e2e] Clerk rate limit during a Clerk step; waiting ${wait / 1000} s, then one retry`);
    await page.waitForTimeout(wait);
    return step();
  }
}

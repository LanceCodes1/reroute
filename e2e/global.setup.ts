import { mkdirSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { clerkSetup } from "@clerk/testing/playwright";
import { PREVIEW_STATE_FILE, cookiesFromSetCookie, needsBypass } from "../src/lib/previewBypass";

// Protected Vercel previews: send the automation secret once, from Node, to the preview host only. Vercel answers
// with a bypass cookie for that host, which Playwright then reuses (storageState). The secret is never in a browser
// request, so it can't reach Clerk or any other host. Nothing here prints the secret.
async function previewBypassCookie() {
  const smokeUrl = process.env.SMOKE_URL;
  if (!needsBypass(smokeUrl)) return;

  const secret = process.env.VERCEL_AUTOMATION_BYPASS_SECRET;
  const host = new URL(smokeUrl!).hostname;
  if (!secret) throw new Error(`VERCEL_AUTOMATION_BYPASS_SECRET is not set, and ${host} is a protected preview.`);

  const res = await fetch(smokeUrl!, {
    redirect: "manual", // Vercel answers 307 with the cookie; we only need that first response
    headers: { "x-vercel-protection-bypass": secret, "x-vercel-set-bypass-cookie": "true" },
  });
  const cookies = cookiesFromSetCookie(res.headers.getSetCookie(), host, Date.now());
  if (res.status >= 400 || cookies.length === 0) {
    throw new Error(`Preview bypass failed: ${host} answered ${res.status} with ${cookies.length} cookie(s). Check VERCEL_AUTOMATION_BYPASS_SECRET.`);
  }

  mkdirSync(dirname(PREVIEW_STATE_FILE), { recursive: true });
  writeFileSync(PREVIEW_STATE_FILE, JSON.stringify({ cookies, origins: [] }));
  // Host name only, so a run log shows where the secret went (one request, to this host).
  console.log(`[e2e] preview bypass: secret sent to ${host} only; ${cookies.length} cookie(s) scoped to ${host}`);
}

// Runs once in the main process before workers start, so CLERK_FAPI / CLERK_TESTING_TOKEN reach every test.
// Clerk setup is only needed for the signed-in specs; skipped when no smoke or navigator test user is configured.
export default async function globalSetup() {
  await previewBypassCookie();
  if (process.env.E2E_CLERK_USER_EMAIL || process.env.E2E_CLERK_NAVIGATOR_EMAIL) await clerkSetup();
}

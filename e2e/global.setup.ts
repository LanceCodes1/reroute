import { clerkSetup } from "@clerk/testing/playwright";

// Runs once in the main process before workers start, so CLERK_FAPI / CLERK_TESTING_TOKEN reach every test.
// Only needed for the signed-in specs; skipped when no smoke or navigator test user is configured.
export default async function globalSetup() {
  if (process.env.E2E_CLERK_USER_EMAIL || process.env.E2E_CLERK_NAVIGATOR_EMAIL) await clerkSetup();
}

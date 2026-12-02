import { clerkSetup } from "@clerk/testing/playwright";

// Runs once in the main process before workers start, so CLERK_FAPI / CLERK_TESTING_TOKEN reach every test.
// Only needed for the signed-in spec; skipped when no smoke user is configured.
export default async function globalSetup() {
  if (process.env.E2E_CLERK_USER_EMAIL) await clerkSetup();
}

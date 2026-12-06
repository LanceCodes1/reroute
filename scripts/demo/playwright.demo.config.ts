import "dotenv/config";
import { defineConfig } from "@playwright/test";

// Demo backup recording (tracker V5). Not part of the smoke suite (that one is ./e2e).
// Run: npx playwright test --config scripts/demo/playwright.demo.config.ts
// Uses the smoke user from .env (E2E_CLERK_USER_EMAIL) through the same Clerk test setup as the smoke suite.
export default defineConfig({
  testDir: ".",
  testMatch: "record-walkthrough.ts",
  globalSetup: "../../e2e/global.setup.ts",
  timeout: 10 * 60_000,
  retries: 0,
  workers: 1,
  reporter: "list",
  outputDir: "../../test-results/demo",
  use: {
    baseURL: process.env.DEMO_URL ?? "https://reroutenav.com",
    launchOptions: { slowMo: 200 }, // human pace between actions
  },
});

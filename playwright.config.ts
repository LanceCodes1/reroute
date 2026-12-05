import "dotenv/config";
import { defineConfig, devices } from "@playwright/test";
import { PREVIEW_STATE_FILE, needsBypass } from "./src/lib/previewBypass";

const smokeUrl = process.env.SMOKE_URL ?? "http://localhost:3000";

export default defineConfig({
  testDir: "./e2e",
  globalSetup: "./e2e/global.setup.ts",
  timeout: 60_000,
  retries: 0,
  reporter: "list",
  use: {
    baseURL: smokeUrl,
    // Protected previews only: the bypass cookie written by global.setup.ts. No header goes to any host.
    storageState: needsBypass(smokeUrl) ? PREVIEW_STATE_FILE : undefined,
    trace: "retain-on-failure",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
});

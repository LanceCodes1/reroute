import "dotenv/config";
import { defineConfig, devices } from "@playwright/test";
import { PREVIEW_STATE_FILE, needsBypass } from "./src/lib/previewBypass";
import { smokeWorkers } from "./src/lib/smokeWorkers";

const smokeUrl = process.env.SMOKE_URL ?? "http://localhost:3000";

export default defineConfig({
  testDir: "./e2e",
  // Persona walkthrough (Lance, Dec 11): opt-in only with PERSONA=1, so the normal smoke never runs it.
  // Demo capture (Lance, Dec 13): opt-in only with CAPTURE=1, recording only.
  testIgnore: [...(process.env.PERSONA === "1" ? [] : ["**/persona/**"]), ...(process.env.CAPTURE === "1" ? [] : ["**/capture/**"])],
  globalSetup: "./e2e/global.setup.ts",
  timeout: 60_000,
  retries: 0,
  // 2 workers against a remote site (Clerk's Development rate limit); local runs keep the default.
  workers: smokeWorkers(process.env.SMOKE_URL),
  reporter: "list",
  use: {
    baseURL: smokeUrl,
    // Protected previews only: the bypass cookie written by global.setup.ts. No header goes to any host.
    storageState: needsBypass(smokeUrl) ? PREVIEW_STATE_FILE : undefined,
    trace: "retain-on-failure",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
});

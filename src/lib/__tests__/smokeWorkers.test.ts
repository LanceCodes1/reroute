import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { REMOTE_SMOKE_WORKERS, smokeWorkers } from "@/lib/smokeWorkers";

// Remote smoke runs use fewer workers: Clerk's Development rate limit tripped on the L3 production smoke (Dec 6, 2026).
describe("smokeWorkers", () => {
  it("uses 2 workers for a preview or production URL", () => {
    expect(REMOTE_SMOKE_WORKERS).toBe(2);
    expect(smokeWorkers("https://reroutenav.com")).toBe(2);
    expect(smokeWorkers("https://reroute-git-c-smoke-workers-lance-codes-1.vercel.app")).toBe(2);
    expect(smokeWorkers("http://example.com")).toBe(2);
  });

  it("keeps Playwright's default for local runs", () => {
    for (const url of ["http://localhost:3000", "http://localhost:3002", "http://127.0.0.1:3001", "http://[::1]:3000"]) {
      expect(smokeWorkers(url), url).toBeUndefined();
    }
  });

  it("keeps the default when no URL is set (the config falls back to localhost)", () => {
    expect(smokeWorkers(undefined)).toBeUndefined();
    expect(smokeWorkers("")).toBeUndefined();
  });

  it("keeps the default for something that isn't a URL", () => {
    expect(smokeWorkers("not a url")).toBeUndefined();
  });

  it("a lookalike host is still remote", () => {
    expect(smokeWorkers("https://localhost.evil.example")).toBe(2);
    expect(smokeWorkers("https://127.0.0.1.example.com")).toBe(2);
  });
});

describe("playwright.config.ts", () => {
  it("passes the setting to Playwright (dropping the line would put remote runs back on the default)", () => {
    const config = readFileSync("playwright.config.ts", "utf8");
    expect(config).toContain("workers: smokeWorkers(process.env.SMOKE_URL),");
  });
});

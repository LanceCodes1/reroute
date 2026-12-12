import { mkdirSync, writeFileSync } from "node:fs";
import lighthouse from "lighthouse";
import desktopConfig from "lighthouse/core/config/desktop-config.js";
import * as chromeLauncher from "chrome-launcher";
import { chromium } from "@playwright/test";
import { lighthouseScores, type LighthouseRow } from "../../src/lib/persona/scorecard";

// Lighthouse for the persona scorecard (Lance, Dec 11): /, /navigator and /compare, mobile and desktop, signed out.
// Read-only page loads. Opt-in, never part of the smoke. Run BEFORE the persona spec; it writes e2e/persona/.out/lighthouse.json
// and the spec puts the scores in docs/review/persona-scorecard.md.
//
//   SMOKE_URL=<site> npx tsx e2e/persona/lighthouse.mts

const site = process.env.SMOKE_URL ?? "http://localhost:3000";
const PAGES = ["/", "/navigator", "/compare"];
const OUT = "e2e/persona/.out";

const chrome = await chromeLauncher.launch({ chromePath: chromium.executablePath(), chromeFlags: ["--headless=new", "--no-sandbox"] });
const rows: LighthouseRow[] = [];
try {
  for (const path of PAGES) {
    for (const mode of ["mobile", "desktop"] as const) {
      const result = await lighthouse(
        new URL(path, site).toString(),
        { port: chrome.port, output: "json", logLevel: "error", onlyCategories: ["performance", "accessibility", "best-practices", "seo"] },
        mode === "desktop" ? desktopConfig : undefined,
      );
      const lhr = result?.lhr;
      const row: LighthouseRow = { path, mode, scores: lighthouseScores(lhr ?? {}) };
      if (path === "/navigator") row.note = "signed out, so this is what the public sees there";
      if (lhr?.finalDisplayedUrl && new URL(lhr.finalDisplayedUrl).pathname !== path) row.note = `${row.note ? row.note + "; " : ""}ended on ${new URL(lhr.finalDisplayedUrl).pathname}`;
      if (lhr?.runtimeError) row.note = `${row.note ? row.note + "; " : ""}error: ${lhr.runtimeError.code}`;
      rows.push(row);
      const s = row.scores;
      console.log(`${path} ${mode}: P ${s.performance} · A ${s.accessibility} · BP ${s.bestPractices} · SEO ${s.seo}`);
    }
  }
} finally {
  chrome.kill();
}
mkdirSync(OUT, { recursive: true });
writeFileSync(`${OUT}/lighthouse.json`, JSON.stringify(rows, null, 2));

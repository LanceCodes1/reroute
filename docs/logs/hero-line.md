# Hero subline and chart label (branch a-hero-line, from origin/main c511e8a; Dec 11)

## 2) Compare chart: "Stops" becomes "Where people stopped" (done; tests first)
- The label is one constant, `STOPS_LANE_LABEL` in `src/lib/pathChart/stopLabels.ts`, used by `PathChart`.
- **Red first:**
  - new unit test `pathChartStopsLabel.test.ts` (2): the exact words, printed once as one line, no "Stops"
  - new e2e `e2e/stops-label.spec.ts` (390 and 1280): inside the chart, one line, no overlap with other chart text. At first it failed: the label was 149 units wide and ran 51 units past the chart's left edge.
- **Fix:** the chart's left margin goes from 108 to 168 units, so the label fits with an 8-unit gap. The plot area narrows from 630 to 570 units. The chart already has a minimum width and scrolls sideways on phones, so the label stays on one line at 390.
- **No existing test pinned "Stops" or the margin, so none changed.**
- **Checks:** tsc and lint clean, 2,197 unit tests pass. Local production build (port 3107, stopped by PID), chart and compare specs (`stops-label`, `u49-compare-dash`, `chart-percent`, `compare-layout`, `r2-compare`, `u46-stack`, `u36-stack-detail`, `u47-turning-points`, `stack`, `compare-demo`, `demo-polish`, `u40-routes-stack`): 105 of 105.

## 1) Landing hero subline (done; tests first; Lance's words, Dec 11)
- **Lance's words:** "Paid programs for people coming home. See what each one pays and where people who went before you ended up." The headline is unchanged ("See where paid programs actually lead."). This answers the persona finding: the judge never said who Reroute is for.
- **Red first:** a new test in `landingStory.test.ts` checks the paragraph right under the headline exactly, keeps the headline, and checks the old line is gone. It failed, then passed.
- **Existing tests changed (Lance approved only tests that pin the old subline; reason dated in each file):**
  - `src/lib/__tests__/landingStory.test.ts`: in "reuses approved copy", the old subline is replaced with the new one.
  - `e2e/landing-hero-art.spec.ts`: the AA test found the subline by its old words, so it timed out on all 4 sizes. The locator now uses the new words, and the 4.5 bar is unchanged. Result: the new subline scores 11.3 to 12.1, and 13 of 13 pass.
- **Not changed (out of scope, flag):** the site's meta description in `layout.tsx` and `manifest.ts` still says "Compare paid learn-and-earn programs by where people who went before actually landed."
- **Checks:** tsc and lint clean, 2,198 unit tests pass, build clean. Local production build (port 3107, stopped by PID): landing, hero art, flow, story, road, `u51-polish`, `r3-polish`, `release2-contrast`, `round-3`, `smoke`, `stops-label`, `u49-compare-dash`. That's 119 passed plus the 4 hero AA tests (which failed only on the old locator) that now pass.

## PR #96 and the preview smoke (Dec 11)
- PR #96 is open (both parts). GitHub checks pass (Vercel, Vercel Preview Comments).
- Lane B's smoke was running when the preview was ready; I waited about 150 s until no other Playwright run was left (watched read only, nothing stopped). Network checked: production answered 200.
- **Full preview smoke** from this checkout (52369b8) on the `a-hero-line` preview, `SMOKE_REQUIRE_ARI=1`, 2 workers: **505 passed, 0 failed, 3 skipped** (the opt-in specs). No retests were needed. Not merged; waiting for "ship it".

## Site description matches the subline (Lance, Dec 11, before merging #96; tests first)
- `src/app/layout.tsx` (page metadata) and `src/app/manifest.ts` now both say exactly: "Paid programs for people coming home. See what each one pays and where people who went before you ended up."
- **No existing test pinned the old description**, so none changed. A new test, `siteDescription.test.ts` (2), checks the manifest's description and the layout's metadata, and that the old wording is gone. It failed first, then passed.
- **Checks:** tsc and lint clean, 2,200 unit tests pass, build clean.

## Meta description: rendered check (Lance, Dec 12; local only, Vercel blocked on billing)
- The source fix was already in 382fbdd. New `e2e/site-description.spec.ts` (2) checks what the browser actually gets: exactly one `<meta name="description">` on `/` with the line word for word, and the same description in the served `/manifest.webmanifest`. It passed on its first run, because the fix was already in. No red step on this branch.
- **Checks:** tsc and lint clean, 2,200 unit tests pass, build clean. Affected specs against my own `next start -p 3107` (stopped by PID afterwards): site-description, brand-kit-icons, landing, landing-story, landing-hero-art, stops-label: **41/41 passed**.
- Committed, not pushed. No preview or production smoke until Lance says Vercel is back.

## PR #96 preview smoke at 79cc6dd (Dec 12, Vercel back on Pro)
- **First run void: lane collision.** It overlapped Lane C's smoke, and both hit Clerk "Too Many Requests" (498 passed, 9 failed, 3 skipped, all sign-in or network errors). I stopped my retest script by its own task id; nothing else was stopped.
- **Rerun: first run void, lane collision.** New lock rule: `~/Projects/.smoke-lock` is created containing "A" only if it doesn't already exist, and the run waits while it exists or any other Playwright is running. The lock was free at 12:08, and the rerun deleted it at 12:17 when it ended. Network checked: production answered 200.
- **Full preview smoke** from 79cc6dd on the `a-hero-line` preview, `SMOKE_REQUIRE_ARI=1`, 2 workers: **507 passed, 0 failed, 3 skipped** (the opt-in specs). No retests were needed. Not merged; waiting for "ship it".

## Shipped: PR #96 (Dec 12, Lance: "ship it" after checking the preview)
- I waited for `demo-safe-2026-12-12b` (b22a31a) to reach origin, then merged origin/main into a-hero-line with no conflicts. Checks: prisma generate, tsc and lint clean, 2,432 unit tests pass (2 skipped), build clean. I pushed 7ff318c, and the preview's Vercel check passed.
- I merged #96 with a merge commit: **79dd889**. Vercel's production status on it was a success, and reroutenav.com serves the new meta description and manifest description.
- **Full production smoke** from a clean origin/main checkout (79dd889) on branch a-log-96: prisma generate first, under `~/Projects/.smoke-lock` (taken 13:28 after a 40 s wait, deleted 13:37), `SMOKE_REQUIRE_ARI=1`, 2 workers: **562 passed, 0 failed, 3 skipped**. No retests were needed. Production answered 200 first. The untracked `e2e/persona/` folder was set aside in the scratchpad during the run, so the checkout matched origin/main exactly, and put back after.
- Tag **`demo-safe-2026-12-12c`** is on 79dd889, pushed alone (tag only).

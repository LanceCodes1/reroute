# Release 4 (Dec 9, 2026, branch c-release-4)

## Build
Base origin/main 05425e1 (= demo-safe-2026-12-09a). Merged origin/brand-kit (PR #82, clean), then origin/a-r3-polish (PR #83). One conflict, src/app/globals.css (both lanes appended a labeled block at the end). Kept both blocks: BRAND KIT v1 lockup hover/focus, then Round 3 polish colors. Checked: braces 74/74 (main 67 + brand 4 + r3 3); every line added by either branch is present once (insertions 19 + 28 = 47, deletions 3 = a-r3-polish's); no conflict markers. No other conflicts.

## Local checks (merge commit eea6340)
tsc clean, lint clean, vitest 140 files / 1956 tests, build OK, full Playwright (production build, 2 workers): 399 passed, 1 skipped (navigator-crud, needs E2E_NAVIGATOR=1), 0 failed.
First full run was invalid: a stale server held port 3100, so 379 tests got connection refused. Not a code failure; rerun on a fresh port is the result above.

## Preview smoke (PR #85, SHA cc86bc8, SMOKE_REQUIRE_ARI=1, 2 workers)
399 passed, 1 skipped (navigator-crud, needs E2E_NAVIGATOR=1), 0 failed (7.7 min). No retests needed.
Preview: https://reroute-git-c-release-4-lance-codes-1.vercel.app

## After "ship it" (not done yet)
Production smoke on reroutenav.com, then tag demo-safe-2026-12-09b.

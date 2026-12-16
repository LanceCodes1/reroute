# c-log-93: prod smoke after merging #93 (Ari Copilot Phase 1), Dec 11

- #94 merged (53893d2) and tagged demo-safe-2026-12-11c. Merged origin/main into c-ari-copilot; tsc, lint, build clean; vitest 2427 passed. Preview smoke (SMOKE_REQUIRE_ARI=1, 2 workers, no other lane running): 561 tests, 558 passed, 0 failed, 3 skipped. #93 merged with a merge commit: dbb1a16. Prod deploy: success.
- Prod smoke from a clean origin/main checkout (branch c-log-93, worktree `reroute-c93`):
  - First attempt never ran tests: the fresh checkout lacked the gitignored generated Prisma client. Copied `src/generated` (schema identical) and ran once more.
  - Second run: 558 tests, 556 passed, 2 failed, 3 skipped.
    1. `hallmark-fixes.spec.ts:67` (`page.goto` net::ERR_TIMED_OUT to /ari): alone 5x = 5/5 passed. Load flake.
    2. `u43-frame.spec.ts:92` ("390 px: every app page: a slim full-width strip..."): alone 5x = 4 passed, 1 failed; 10 more runs = 3 failed. Failures seen: at `/sign-in` the label's font weight is below 700, and once a null bounding box for the logo link. Retest rule NOT met.
  - Copilot is hidden on /sign-in, and the test never touches it, so this looks like an existing timing race in that test, but I cannot prove it was not there before #93 (no pre-#93 prod to compare).
- Result: no demo-safe tag pushed, no rollback. Stopped for Lance.

Lance, Dec 12: tagged anyway. u43-frame.spec.ts:92 is an old test with a timing race (it flaked on the /stack gap on Dec 10, before #93), it fails at /sign-in where Copilot is hidden, and prod has served dbb1a16 all day with no issue. Fix the test after Demo Day.

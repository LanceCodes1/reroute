# c-log-124: prod smoke for #124 (Compare line, mic 5 s)
- Merge commit 85a0922ccd223e7f4249629b77f8b26b73d24cea (origin/main with #122 and #123 merged in first; units 2701, tsc, lint, build clean; ari-copilot + mic specs 71 passed locally).
- Clean checkout, prisma generate first, under the lock, SMOKE_REQUIRE_ARI=1, 2 workers: 690 passed, 0 failed, 11 skipped, 0 network errors.
- Tagged demo-safe-2026-12-15c (tag only).

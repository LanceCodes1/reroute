# c-log-117: prod smoke for #117 (phone fix 2)
- Merge commit e3843686089361cea575c77c6a42f8b762cb250b (origin/main merged into the branch first; units 2615, tsc, lint, build clean).
- Clean checkout of that commit, prisma generate first, under the lock, SMOKE_REQUIRE_ARI=1, 2 workers: 665 passed, 0 failed, 11 skipped, 0 network errors.
- Tagged demo-safe-2026-12-14h (tag only).

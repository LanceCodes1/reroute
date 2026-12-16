# c-log-101: #101 (spark, no tuck) ship log, Dec 13, 2026

- Preview smoke (SMOKE_REQUIRE_ARI=1, 2 workers, under ~/Projects/.smoke-lock, run once): 576 tests, 570 passed, 0 failed, 6 skipped. Clean.
- #101 merged with a merge commit: be479101d95332a2a3d67ced544cfadaf46b8db9. Prod deploy succeeded.
- Prod smoke from a clean checkout (c-log-101, prisma generate first), same rules: 576 tests, 569 passed, 1 failed, 6 skipped.
- Failure: e2e/r2-compare.spec.ts:57 "at 1280: Where it led draws one person per counted report..." Assertion at line 76: the people icons must sit under the figure; Expected y >= 399.25, Received 384.25 (about 15 px too high).
- Retest rule: ran the test alone 5 times, 15 s apart, under the lock. The 1280 variant failed 5 of 5 (the 390 variant passed). A consistent failure, not a flake. Retest rule NOT met. A sixth diagnosis run gave the same numbers.
- Result: NO TAG pushed. No rollback. Stopped per Lance's rule.
- Not the spark: the failing check is Compare's "Where it led" layout. Root cause not yet found. Candidates: a change that reached main after the preview build (#95, #100, #96, #98), or a preview-vs-prod difference. The #101 preview smoke passed this same test.
- Tags demo-safe-2026-12-13a, b and c already exist on origin (from other lanes); none are mine.

## Resolution (Lance, Dec 13)
- The r2-compare:57 failure was a false alarm. My prod smoke ran from a checkout from before #102, but prod already served #102 (Compare mid widths), which moved the people icons beside the figure at 768-1439 px on purpose.
- Lane A's prod smoke from origin/main at 1bcc03d (includes #101) passed 582/0/6 and was tagged demo-safe-2026-12-13c. No tag from this lane.
- Lesson: run the prod smoke only from a checkout of exactly what is deployed (fetch origin/main and check the deployed commit first).

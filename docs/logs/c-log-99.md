# c-log-99: #99 (push-to-talk mic with confirm step and fixes) ship log, Dec 14, 2026

- Lance tested the mic on the preview and said ship it. origin/main was not ahead of c-copilot-mic (55c6ba5), so no extra merge. #99 merged with a merge commit: 71b78c47ee16824b656ccdcccaca9b04202d62d6. Prod deployed (Vercel success).
- Preview smoke before the merge (55c6ba5): 602 passed, 0 failed, 8 skipped, 0 network errors.
- Prod smoke from a clean checkout of exactly 71b78c4 (c-log-99, prisma generate first), SMOKE_REQUIRE_ARI=1, 2 workers, under the lock with a trap: 602 passed, 0 failed, 8 skipped, 0 network errors. No retest needed.
- Tag: demo-safe-2026-12-14b on the merge commit (12-14a already existed from another lane). Tag only.

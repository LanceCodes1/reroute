# Release 2: one combined test copy (Tue Dec 8, 2026): STOPPED at a conflict outside the allowed areas

**Prompt (Lance):**
- Branch `b-release-2` from the latest `origin/main`, then merge in order: `origin/c-u47-turning-points`, `origin/c-u50-theme`, `origin/b-u48-ari-clear`, `origin/b-u49-compare-dash`.
- I may resolve conflicts in docs, tests, the Ari page and Compare. Any conflict anywhere else: STOP.
- PR only. No merge, no production deploy.

**Before:** waited for tag `demo-safe-2026-12-08f`. It appeared at 17:40 on `origin/main` 52ce638. Part 1 (U49, PR #76; the U48 follow-up on PR #73) finished first.

**What happened:**
1. `b-release-2` from `origin/main` 52ce638.
2. Merged `origin/c-u47-turning-points`. One conflict, in `docs/design/PROGRESS.md` (allowed): both sides added a line to the checklist, and I kept both (commit 2c7c533).
3. Merged `origin/c-u50-theme`. Conflicts:
   - `docs/design/PROGRESS.md` (allowed).
   - **`src/app/globals.css` (not in the allowed list): STOP.** Main's U41 landing rules (scroll padding, `.ari-card`, `.hero-fade`) and U50's dark-mode rules (`html.dark`, `.lift-within`, …) each add their own block at the same spot. Keeping both blocks looks correct, but it is outside what I may resolve. The merge was aborted. The branch holds only main + U47.

**Dry run (a throwaway branch, deleted; nothing kept):**
- I resolved each conflict by keeping both sides, only to see what comes next.
- `origin/b-u48-ari-clear` conflicts in `PROGRESS.md` and again in **`src/app/globals.css`** (U48's `ari-glow` keyframes beside U50's blocks).
- `origin/b-u49-compare-dash` conflicts only in `PROGRESS.md`.
- No other code file conflicts.

**Not done:** dark/light checks of the Ari cards and Compare boxes, types, lint, tests, build, browser tests, the reviewer, the PR, and the preview smoke.

**For Lance:** may I resolve `src/app/globals.css` by keeping both sides (two places: the U50 merge and the U48 merge)? Then I continue with the rest of Part 2.

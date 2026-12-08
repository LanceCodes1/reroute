# U36: no neglected pages (Mon Dec 7, 2026, W12)

**Prompt (Lance):** Branch `u36-stack-detail` from the latest origin/main. DESIGN-SYSTEM.md is the boss. Don't touch Ari, Compare's layout, Routes, numbers or the database. Tests first. Existing tests must not change.
1. Program page: a clear "Add to compare" control that reuses the Programs page's compare selection and bar. "Share what happened" at least 44 px tall.
2. Build my stack: when it's empty, a "Try an example" button that fills two real sample programs and start months. The pair is neutral and never called best, and it can still be changed or cleared. Clear at least 44 px tall.

**Design choice (flag for Lance):**
- Compare picks were React state on the Programs page only, so a program page couldn't share them.
- They now live in this tab's `sessionStorage`: program ids only, gone when the tab closes, not in the database.
- The Programs page and every program page show the same picks and the same bar.
- Side effect: picks now survive moving between pages in the same tab (before, leaving /programs dropped them).
- Picks are filtered against active program ids from the server, so a retired or unknown id never counts.
- If storage is blocked or won't save, picks fall back to memory for that page.

**What changed:**
- `src/components/CompareSelection.tsx`: shared picks, as above. Takes `activeIds`.
- `src/lib/comparePick.ts`: pure `parsePicks` and `serializePicks`. At most 3, strings only, no repeats.
- `src/components/AddToCompare.tsx` (new):
  - "Add to compare" (plus icon) becomes "Remove from compare" (check icon). The label carries the state.
  - With 3 already picked, it is off and says "You've picked 3. Remove one to add this program."
  - Size `action` (52 px), outline style.
- `src/app/programs/[id]/page.tsx`: the control sits under the pay and outcome card, with the shared bar.
  - It also reads the active ids (`select: { id }` only, read-only).
- `src/app/programs/page.tsx`: passes the card ids as `activeIds`.
- `src/components/CompareBar.tsx`: Clear has a 44 px tall tap area. The Programs page bar gets this too.
- `src/components/ShareReport.tsx`: "Share what happened" goes from `lg` (36 px) to `action` (52 px).
- `src/lib/stack/stackExample.ts` (new): Gold Coast Solar Fellowship from Month 1, then Community Health Worker Fellowship from Month 4.
  - Both are active and verified, both pay hourly, and neither is in the demo trio.
  - It is offered only when both are available. The words never say "best".
- `src/components/StackBuilder.tsx`:
  - "Try an example" shows only while nothing is picked. It fills both programs and months like a normal edit, then moves focus to the first Program select.
  - Clear goes from 32 px to 52 px.

**Tests (red, then green):**
- `src/lib/__tests__/u36Picks.test.ts` (6): parsing picks, and that the example is two real, active, non-trio programs with valid months, offered only when both are available.
- `e2e/u36-stack-detail.spec.ts` (13). All 12 first-round tests failed against production before the change.
  - 44 px+ controls and no sideways scroll at 390, 1024×640 and 1280×800 (program page and stack).
  - Shared picks both ways, Programs page → Compare.
  - Remove and Clear.
  - A gone id doesn't count.
  - The full state and its reason.
  - Keyboard: Tab reaches the control with a 3 px ring, and Enter adds it.
  - The example fills, can be changed and cleared, isn't called "best", and keeps focus.
  - Reduce Motion.
- No older test changed. The new spec was adjusted after review (no `aria-pressed`, a focus check, the gone-id test).

**Checks:**
- tsc and lint clean, build OK, Vitest 1,433 passed.
- Local Playwright (production build): 120 passed, 1 skipped, 1 failed. The failure is the local Ari daily limit Lance accepted; the preview smoke is the Ari gate.

**Fresh reviewer:** no HIGH flags. Fixed:
- MEDIUM: focus was lost after Try an example.
- MEDIUM: `aria-pressed` with a changing label.
- MEDIUM: old or retired picks filled the 3 slots.
- LOW: a failed storage write left the toggle doing nothing.

Left (LOW):
- "Try an example" flashes in briefly before a saved stack loads, the same as the existing empty-form flash.
- The example is saved as the person's stack, so it can be changed or cleared.
- The bar's "1 picked" is rarely announced by screen readers. This was already true on the Programs page.
- When full, the off button's reason can't be reached by Tab; it's visible beside the button.
- The bar's Clear drops focus. This was already true on the Programs page.

**Screenshots:** `docs/design/references/u36/`:
- `program-added-{390,1024,1280}.png`
- `stack-empty-{390,1024,1280}.png`
- `stack-example-{390,1024,1280}.png`

**Preview smoke** (SMOKE_REQUIRE_ARI=1, PR #60, 226b8d0, run once): **121 passed, 1 skipped, 0 failed** (1.9 min). The skip is navigator CRUD. The signed-in Ari test got Ari's take. Not merged: waiting for Lance.

**Ship attempt (Dec 7), stopped.**
- Tag `demo-safe-2026-12-07i` appeared (996ca1a, merge of #58). I merged origin/main into `u36-stack-detail` with no conflicts.
- Local checks: tsc and lint clean, build OK, Vitest 1,463 passed. Local Playwright: 121 passed, 1 skipped, 1 failed (the local Ari daily limit Lance accepted).
- Pushed 579a7b5. Preview smoke (SMOKE_REQUIRE_ARI=1, run once): **121 passed, 1 skipped, 1 failed** (1.9 min). The signed-in Ari test passed.
- The failure: `e2e/keyboard-motion.spec.ts:73`, "Reduce Motion › /compare?ids=…demo trio: nothing moves". It expected no moving CSS animations and got `css: ["borderLeftColor", "borderTopColor"]`, a border-color transition.
  - The test's pattern `/…|top|left/i` matches "borderTopColor" and "borderLeftColor" by name, so a color change counts as movement. Nothing changed position or size.
  - U36 doesn't touch /compare. It may come from the merged main (#58), or it may be a one-off.
- Per Lance's rule I didn't rerun. Not done: merge of #60, production smoke, tag `j`.

**Test change (Lance approved, Dec 8): `e2e/keyboard-motion.spec.ts` Reduce Motion css check.**
- Reason: property names like `borderTopColor` and `borderLeftColor` matched "top" and "left", so a color transition counted as movement. Only the css check changed: names ending in "color" are ignored. Everything else still fails.
- Proof (temporary code, then removed): a real CSS transition on /about. `border-top-color` passed; `transform`, `top` and `border-top-width` each failed.
- That spec 5 times on a local production build: 18 passed each run.
- Checks: tsc and lint clean, build OK, Vitest 1,463 passed, local Playwright 122 passed, 1 skipped, 0 failed (the Ari limit had reset).

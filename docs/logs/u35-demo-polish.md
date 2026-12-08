# U35 demo polish (Mon Dec 7)

**Task (Lance):** five layout and motion fixes from the demo rehearsal (About placeholders, Compare first screen, chart reveal, chip org names, Routes first screen), tests first, one commit per item; no Ari, numbers, colors or database changes. Then, read-only: the top 3 problems on Build my stack and a program detail page. Branch `u35-demo-polish` from origin/main `e52f37b` (#55 merged; that commit is tag `demo-safe-2026-12-07g`, so there was nothing to merge in).

**Built (measured on a local production build, sidebar collapsed at 1024):**

| Item | Before | After |
|---|---|---|
| 1 About placeholders | 3 dashed empty boxes | gone, cards end after their text |
| 2 Compare demo trio: chart on the first screen | 209 px at 1280×800, 49 px at 1024×640 | **327 px** and **126 px** (goals 300 and 120) |
| 3 Path Builder reveal | about 2.5 s (1.6 s lines plus 0.3 s stagger, fades after) | **≤ 600 ms** in all (`revealTiming`: 0.32 s lines, 0.06 s stagger, bands and labels inside); Reduce Motion instant |
| 4 Chip org names | cut with "…" at 1024 | wrap, 2 lines at most at 390, 1024 and 1280 |
| 5 Routes month bars | 513–693 px: whole at 1280; at 1024 only the empty top half (scale headroom and pins) on screen | 473–637 px: whole bars area on screen at **both** 1280×800 and 1024×640, all 3 roads |

- Compare: tighter page top and gaps, the Path Builder title and its one-line description share a row on md+, summary cards at 16 px values / 14 px labels (same words), chart card 12 px top padding.
- Routes: name and tagline share a line on md+, smaller gaps, bars area 120 px (was 128) plus 44 px pin room (was 52); one shared money scale, pins, key moments, totals, words and 48 px tabs unchanged.
- Screenshots: `docs/design/references/u35/before/` and `after/` (1280 and 1024 for Compare, About, Routes ×3 roads; 390 Compare).

**Tests:**
- Changed with Lance's OK (item 1): `aboutView.test.ts` "shows three numbered road cards…" now requires no placeholder, no dashed box and no `mt-auto` gap (it required 3 placeholders). Red on the old code, then green. No other existing test changed.
- New: `src/lib/__tests__/revealTiming.test.ts` (5) and `e2e/demo-polish.spec.ts` (11): reveal ≤ 600 ms measured from real frame changes, Reduce Motion instant, chart px goals with summary words and sizes, chip org names at 3 sizes with 44 px Remove taps, Routes bars for all 3 roads (1280 whole, 1024 top half and whole) with 44 px tabs. All red first on the old build except the Reduce Motion guard and the two stated Routes goals, which the old layout already met; the stricter "whole bars at 1024" test was red.
- vitest 1427 passing (99 files) · tsc · lint · build clean. Local e2e on the production build: 107 passed, 1 skipped, 1 failed (the known local-only signed-in Ari "smoke user over today's limit").

**Read-only (not fixed):** see the PR. Build my stack starts empty (half the first screen blank, no example); its Clear button is 32 px tall; the program detail page has no way to add the program to a comparison, and Share what happened is 36 px tall.

**Reviewer (fresh, task text verbatim):** no high.
- Medium: summary values went from 18 to 16 px (still the 16 px body minimum; DESIGN-SYSTEM card headings are 18/20): **Lance's call**, left at 16.
- Medium: the routes pin room had no slack with a larger browser font. **Fixed:** the bars area is now a minimum height, so it grows instead of spilling (same layout at the default font).
- Low: org names have no hard 2-line cap (only the demo names are tested; a longer name could take 3 lines, still never cut). Accepted.
- Low: `lib/motion.ts` still has its own `chart: 0.5`, not tied to `revealTiming`. Accepted (both inside 400 to 600 ms).
- Low: `motion.md` still described the old chart timing. **Fixed.** PROGRESS.md now has a U35 line, and the screenshots are committed.
- After the fixes: vitest 1427 · tsc · lint · build clean; `demo-polish.spec.ts` and `routes.spec.ts` 13/13 on the local production build.
- Smoke on preview (SMOKE_REQUIRE_ARI=1, PR #59, 2 workers): 108 passed, 1 skipped (N6), 0 failed; signed-in Ari gave Ari's take.

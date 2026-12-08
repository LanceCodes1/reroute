# U3: first-time tip (Mon Dec 7, 2026)

**Task (Lance):** On /programs, under the "Programs" heading, add "Check Compare on 2 or 3 programs to see where each one led." On the landing page, make the existing "Sample data" label 14 px, same words and colors. Don't touch Compare, Ari or the chart. Tests first; don't change existing tests.

**Built** (branch `u3-first-time-tip` off origin/main `5696abe`):
- `src/components/ProgramsHeader.tsx` (new): the `h1` "Programs" (unchanged classes) and the tip right under it, word for word, as 16 px body text in the foreground color. `src/app/programs/page.tsx` renders it in place of the bare `h1` (a component, so it can be render-tested without the database).
- `src/app/page.tsx`: the landing "Sample data, not real opportunities." pill goes from `text-xs` (12 px) to `text-sm` (14 px). Same words, same `text-muted-foreground`, border and pill shape.
- Not touched: Compare, Ari, the chart, prisma, existing tests.

**Tests:** new `src/lib/__tests__/firstTimeTip.test.ts` (4), red first (missing component; the label still `text-xs`), then green: the tip is the next element after the one `h1`, word for word, at body size; the landing label is `text-sm` with the same words, color and pill classes. No existing test changed.

**Verified (automated):**
- vitest 1301 passing (82 files) · tsc clean · lint clean · build OK
- Full local e2e (port 3002, 5 workers): 68 passed, 1 skipped (N6)
- Browser check on the local production build: no sideways scroll on `/` or `/programs` at 390 or 1280 px. The label renders at 14 px. At 1280 × 800 the landing headline ends at y 317 and both buttons at y 465, so both fit. The tip is 16 px, 12 px under the heading.
- Screenshots: `docs/design/references/u3/` (landing and programs at 390 and 1280).
- Smoke on preview (SMOKE_REQUIRE_ARI=1, PR #51, 2 workers): 68 passed, 1 skipped (N6); signed-in Ari's take 13.6 s

**Known limitations:**
- No fresh reviewer subagent was run for this two-line change.
- The tip says "Check Compare"; the card control is a checkbox labeled "Compare", so it matches.

**Shipped (Lance, "ship it", Dec 7):**
- PR #50 merged with a merge commit (503477d).
- PR #51's branch was updated from main on GitHub; Vercel was green. #51 merged (c6ff2c7). Neither PR conflicted.
- Production smoke on reroutenav.com after c6ff2c7 deployed (SMOKE_REQUIRE_ARI=1, from b-log-u32): **86 passed, 1 skipped, 0 failed** (1.4 min). The skip is navigator CRUD. Ari's take took 14.8 s.
- Tagged `demo-safe-2026-12-07b` on c6ff2c7; only the tag was pushed.
- Lance accepted the one Ari backup answer in the U32 follow-up preview smoke and the listed flags.

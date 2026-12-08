# U40 Routes and Build my stack polish (Tue Dec 8)

**Task (Lance):** Routes gets a one-line first screen with the road and its key moments as the star, plus program links that exist (never invented). Build my stack gets a one-line intro, a result that reads at a glance, and linked program names, keeping Try an example and Clear. Both pages use the existing `.lift`/`.glow` on clickable things only, press on phones, and Reduce Motion. Sample data labels and every number stay. No ranking, no new packages, no math, data or storage changes. Compare, Ari, AppShell, appShell.ts, AuthLink, sign-in and /navigator are untouched. Branch `c-u40-routes-stack` from origin/main `0321a75` (U37 merged, tag demo-safe-2026-12-08a).

**Routes (built):**
- Intro under the h1, one line: "Three fictional first years home, month by month. See where each road led before you pick yours." It replaces "Same starting point, three different roads. Pick one to see how its first year went."
- The road's month bars and its three key moments sit side by side from 1024 px, before the totals. On phones they stack: bars, key moments, then totals. The totals, their words and every number are unchanged (`routeSummary`).
- Program names link to `/programs/<id>`:
  - In a key moment that falls in a program month (for example Short-term income, Month 4 → Studio Crew Pathway).
  - In the month-by-month list.
  - Only for programs that are active in the seed data the page already uses (`programLinks`). A retired program keeps its name as plain text; an unknown id stays as is.
  - Links are 44 px tall.
- The unselected tabs and the "All three side by side" cards get `.lift` (lift and glow on hover, press on phones, glow only under Reduce Motion).

**Build my stack (built):**
- The intro is one line: "Pick two programs, see your money month by month."
- The result reads at a glance:
  - The three big figures (Over Year 1, Months at $0, First paid month) now come right under the heading and the hand-off sentence, above the bars.
  - Under the bars, a line says who pays which months in words, such as "Months 1–3: Gold Coast Solar Fellowship · Months 4–12: Community Health Worker Fellowship" (`payerSpans`, display only, read from `combineStack`'s `source`).
- Program names link to their pages in the heading, the who-pays line and the effort lines. The list links are 44 px tall; the heading's links stay inline in the sentence. "(if hired)" stays outside the link.
- Try an example and Clear are kept and get `.lift`. The hand-off sentence and every figure are unchanged.

**Tests:**
- No existing test changed.
- New unit tests:
  - `u40Helpers` (10): programLinks and payerSpans.
  - `u40RoutesView` (10): the intro line, the chart and moments together before the totals, links only to active programs, lift only on links and buttons, no ranking or percent.
- New e2e: `u40-routes-stack.spec.ts` (9).
  - Routes at 1280×800: bars and all three moments on the first screen. A key-moment link opens the program. Strip hover lifts while totals don't move. At 390 px: no sideways scroll and links are 44 px+.
  - Stack at 390 and 1280: totals above the bars, who pays in words, links. The buttons lift and the result card doesn't.
  - Reduce Motion: nothing moves on hover.
- Red on the old pages (production, read-only): 7 failed, 2 passed. The Reduce Motion guard passed, as expected. The 390 link check passed vacuously, so it now requires the link.
- The program-link e2e waits up to 15 s for the program page. It reads the database and showed "Loading program…" for over 5 s in parallel runs; a single run takes 0.8–1.9 s, the same as a click from the Programs list.
- Results:
  - vitest: 1538 passing · tsc · lint · build clean.
  - The Routes and stack e2e (new plus routes, demo-polish, stack, u36, states, keyboard-motion): 62 passed. The new spec passed 27/27 over 3 repeats.

**Reviewer (fresh, task text verbatim):** no high.
- Medium: Routes decides links from the seed list, not the database. If a navigator retires a route program, its link would open "not found". **Lance's call:** left as is. The page stays static on the seed data it already uses, as the landing preview does, and all four route programs are active today.
- Medium: a non-active seed program would show as its id. **Fixed:** it keeps its name as plain text, with no link (new test).
- Medium: the stack's program links were under 44 px. **Fixed:** the who-pays and effort links are 44 px tall; the heading's links stay inline in the sentence.
- Low: the who-pays line could squeeze a one-month span. **Fixed:** it goes side by side only from md up, and long names wrap.
- Low: the selected (amber) tab also lifted. **Fixed:** only unselected tabs lift.
- Low, noted: the outline button's own 1 px press under Reduce Motion is pre-existing (Button), so I didn't change it.
- After the fixes: vitest 1538 · tsc · lint · build clean. Full local e2e: 147 passed, 1 skipped, 0 failed.

**Name ideas (no renames made):**
- Routes: "First-year roads", "Three ways the first year went", "Sample roads home".
- Build my stack: "Plan my first year", "Stack two programs", "My money, month by month".

**Screenshots (outside the repo):** `/Users/lancegonzalez/Projects/reroute-u40-screenshots/` has Routes (first screen and full) and Build my stack (empty, and the example's full result) at 390×844 and 1280×800.
- Smoke on preview (SMOKE_REQUIRE_ARI=1, PR #63, 2 workers): 147 passed, 1 skipped (N6), 0 failed. Not merged: waiting for Lance.

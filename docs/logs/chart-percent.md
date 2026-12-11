# b-chart-percent: "about N%" on the Compare Where it led figure (Thu Dec 10, 2026, W12)

## Ask (Lance, Dec 10)
On the Compare icon arrays ("2 of 11"), show the percentage on hover, tap and keyboard focus, like "2 of 11 · about 18%".
One shared helper computes it from the same counts the chart uses; unit tests first (rounding, 0 of 0, "not enough
reports"). Always "about". No new colors, no ranking words. Phone tap, proper aria. Sample data labels kept.

## Decisions (Lance, plan approval)
1. Spec exception added, dated, to `docs/scope.md` and `docs/design/DESIGN-SYSTEM.md`: hover/tap/focus only, never on
   screen by default, never sent to Ari.
2. Above 24 known answers (words only, no people row) the figure still shows the percent.
3. Honest edges: a nonzero count that rounds to 0 says "under 1%"; a count below the total that rounds to 100 says
   "over 99%". Unit tests for both.

## What was built
- `src/lib/aboutPercent.ts`: `aboutPercent(count, total)`. Whole numbers, halves up, integer math (no float drift at
  12.5 or 99.5). `null` for 0 of 0 and bad counts.
- `src/lib/compareDash.ts`: each Where it led item carries `share: { count, total }`, the same `jobCount`/`knownCount`
  that build "X of Y" and the people row; `null` for "Not enough reports yet." and in the other two boxes.
- `src/components/PercentTip.tsx` (client): the figure and its people become one `<button type="button">`, named by its
  words ("2 of 11 got a job within 90 days of leaving"). Mouse hover, keyboard focus (`:focus-visible`) or a tap opens
  a `role="tooltip"` linked by `aria-describedby`, with `aria-expanded`. Escape, a tap outside, blur or a second tap
  closes it. The tip is in the page only while open. Popover colors (the chart tooltip's), no motion.

## Deviation from the plan (flag)
The plan put the "about 18%" string in the dash data. Existing test `u49CompareDash.test.ts` #9 ("no % anywhere" in the
dash JSON) failed. The test was not changed: the dash carries the counts instead, and the tip calls `aboutPercent` at
display time. Same single helper, same counts.

## Tests
- Unit, tests first (watched fail: module missing), then green: `aboutPercent.test.ts`, 10 tests (rounding and halves,
  exact 0%/100%, "under 1%", "over 99%", 0 of 0 and bad counts, no ranking words, counts match X of Y, not enough
  reports, above 24, other boxes and Ari input carry no percent).
- E2E `e2e/chart-percent.spec.ts`, 12 tests (9, plus 3 from the review): closed by default (no % on screen, button names, Sample data label), mouse
  hover, keyboard Tab/Escape/Enter/Tab, phone tap/second tap/tap outside (touch, 390 px, stays on screen), not enough
  reports has no trigger, open tip AA plus popover colors in light and dark at 390 and 1280.
- Local, port 3005, production build, before the review fixes: full e2e 427 passed, 18 skipped, 0 failed. Units 2044/2044,
  tsc and lint clean.

## Fresh review (no HIGH)
Fixed (commit `61ec8b8`, no existing assertion changed; three new e2e checks added):
- MEDIUM 1, tip not hoverable (WCAG 1.4.13): hover now tracked on the wrapper (figure and tip), and the 4 px gap is
  padding, not margin. New check: moving the mouse from the figure onto the tip keeps it open.
- MEDIUM 2, screen readers likely never heard the percent (`aria-describedby` attached after focus): a `role="status"`
  line, empty while closed, now says "2 of 11 · about 18%" when the tip opens. New check.
- LOW 4, Tab then Enter hid the tip: Enter/Space now show it (Escape hides it; a second tap still hides it on a phone).
- LOW 5, two tips could be open (keyboard on one, mouse on another): one at a time. New check.
- LOW 6, misleading comment: fixed. LOW 8: tip `z-20`; screenshots at 1280 and 390 with the 3rd item open, the tip draws
  over the box's legend and the next card, nothing clipped.
Flagged for Lance, not changed:
- LOW 3: `aria-expanded` on a tooltip trigger is unusual (screen readers may say "collapsed"). Kept because the tap
  makes it a toggle; dropping it would change this branch's own e2e assertions.
- LOW 7: the Where it led box is a `tabIndex=0` group and now holds a button: two tab stops in one box (DESIGN-SYSTEM
  says no nested interactive controls inside a card; the box is a group, not a control). Option: drop the box's
  `tabIndex` for Where it led only.

## Regression caught and fixed
Full run after the review fixes: 428 passed, 18 skipped, 2 failed: `r2-compare.spec.ts:57` at 390 and 1280. The new
status line used the `sr-only` class, so the row's `.sr-only` locator matched two elements. Fixed in the code, not the
test: the status line is hidden the same way without that class name.

## Final local run (port 3005, production build with all fixes)
- Full e2e: 425 passed, 18 skipped, 5 failed. Failures: `brand-kit-lockup:78` (landing bar measured 56, needs at least
  64), `u49-compare-dash:20` at 390 and 1280 (the page never loaded; 0 boxes after 5 s), `u46-stack:91` and
  `u48-ari-clear:86` (60 s page-load timeouts). None touch this change.
- Retest rule (slow loading): each failing test run alone 5 times: brand-kit-lockup:78 5/5, u49-compare-dash:20 5/5
  (both sizes), u46-stack:91 5/5, u48-ari-clear:86 5/5. Then r2-compare, chart-percent and u49-compare-dash together:
  31 passed.
- Units 2044/2044, tsc and lint clean, build OK.

## Preview
PR #88. Vercel preview (`e589751`): success. chart-percent, r2-compare and u49-compare-dash against
https://reroute-git-b-chart-percent-lance-codes-1.vercel.app (2 workers): 31 passed. Stopped for Lance's preview check.

## Decision 1 (Lance, Dec 10, after the preview check): Where it led box is no longer a tab stop
- Lance: preview check passed. Remove the Where it led box's own tab stop (that box only). Keep `aria-expanded`. Keep
  "under 1%" / "over 99%".
- Test first: new e2e "the Where it led box is not a tab stop" (no tabindex on it; Pay now and Projected Year 1 keep
  `tabindex="0"`; Tab goes Pay now box → the three figures → Projected Year 1 box; Shift+Tab back). Watched it fail on
  the old build (Tab from Pay now landed on the box).
- This branch's own keyboard tests started from `led(page).focus()`, which no longer gives focus, so they now start from
  the Pay now box (`focusBeforeLed`). This follows Lance's decision; no assertion was loosened. No test outside
  chart-percent changed (u49's keyboard tests tab to the Pay now box).
- Code: `CompareDash.tsx`: `tabIndex` is left off for the Where it led box only.
- Local: chart-percent, u49-compare-dash, r2-compare, keyboard-motion: 50 passed. Units 2044/2044, tsc, lint, build.
- Local full e2e on the new build: 427 passed, 18 skipped, 4 failed (theme:80 and u39-ari-page:40 60 s page-load
  timeouts; u39-ari-page:21 element never appeared; u48-ari-clear:132 Clerk "Too Many Requests"). Each run alone 5 times,
  15 s apart: 5/5 for all four.

## Full preview smoke (`c018594`, Vercel success, SMOKE_REQUIRE_ARI=1, 2 workers)
- 430 passed, 18 skipped, 1 failed. `ari-signed-in` gave Ari's take (10.0 s): no backup.
- The failure: `u43-frame.spec.ts:19` at 1280 on /stack: the gap between the label and the theme switch measured
  25.5 px (limit 24). This is NOT slow loading, a dropped connection or an Ari backup, so the retest rule does not
  cover it, and it is not counted as passed. This branch changes neither the header nor /stack.
- For information only, run alone 5 times, 15 s apart, on the same preview: 5/5 passed. Likely a font-loading timing
  measurement; Lance decides.
- Stopped before merge.

## Decision (Lance, Dec 10): u43-frame /stack gap
Lance accepted the `u43-frame.spec.ts:19` /stack gap (25.5 > 24) as a **known flaky test, fix after Demo Day**. Reasons:
Lane C hit the same failure on an unrelated branch; this branch doesn't touch the header; it passed 5/5 alone. For the
next smokes on this PR it counts only if it passes 5/5 alone.

## Ship (Lance, Dec 10)
- Waited for `demo-safe-2026-12-10a` (Lane A, #89): the first 90-minute wait ran out; on the second wait it appeared at
  23:19 PST on `425950b`.
- Merged origin/main into b-chart-percent: no conflicts (`4ba42f9`). tsc clean, units 2156/2156, lint clean, build OK.
- Preview smoke (`4ba42f9`, SMOKE_REQUIRE_ARI=1, 2 workers): 450 passed, 20 skipped, 0 failed. `ari-signed-in` gave
  Ari's take (9.9 s), no backup. No retest needed; the known u43 /stack flake did not occur.
- PR #88 merged with a merge commit: `92e5cdc`. Production deploy succeeded; reroutenav.com serves the percent tip.
- Production smoke, run from the log branch `b-chart-percent-log` (from origin/main): 449 passed, 20 skipped, 1 failed:
  `landing-flow.spec.ts:92` at 1440, `page.goto: net::ERR_NETWORK_CHANGED` (dropped connection). Retest rule: alone 5
  times, 15 s apart: 5/5 passed. `ari-signed-in` gave Ari's take (9.0 s), no backup.
- Tagged `92e5cdc` as `demo-safe-2026-12-10b`; pushed only the tag. No broad pkill.

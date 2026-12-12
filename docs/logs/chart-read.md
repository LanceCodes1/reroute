# b-chart-read: make the Compare chart readable at a glance (Fri Dec 11, 2026)

Source: Lance's decision from the class dry-run feedback on the Compare chart. Branch from fresh origin/main (`92e5cdc`).
Skipped as asked: toggle, pie chart, carousel, marquee.

## What changed
1. **Where it led shows its percent:** "2 of 11 (18%)", "6 of 7 (86%)", "7 of 8 (88%)". Whole numbers, halves up, from
   the same counts (`wholePercent` and `whereItLedLabel` in `src/lib/aboutPercent.ts`; the edges stay honest: "under
   1%", "over 99%"). People icons kept, neutral text color, no ranking words. "Not enough reports yet." has no percent.
   The dash data still carries counts only, so no percent reaches Ari or Ask another AI.
2. **The hover/tap tip is removed** (Lance: "Remove the tip"); `PercentTip.tsx` is deleted, and the Where it led box is a
   tab stop again like the other two boxes.
3. **Takeaway under the chart** (`chartTakeaway` in `src/lib/pathChart/takeaway.ts`), one sentence per program, in the
   chart's order. Demo trio: "CashOut Crew pays from Month 1, then drops at Month 3. Overnight Resident Aide pays from
   Month 1 and stays about flat, if hired. Peer Support Specialist Scholarship starts at $0 and climbs at Month 7, if hired."
   Rules: a change of a quarter or more from the start counts as a climb or a drop; unknown months are skipped (never
   $0); "if hired" for a JOB path's whole line, or a climb after the program ends (a training's pay after it is a job).
   Only chart labels appear as digits (Month N, Year N, $0).
4. **"How to read this"**: a slim link on the projection label's row (no added height at 1280) opens a native popover
   with three steps; Escape, a tap outside or Close hides it, and focus returns to the link. It's 44 px tall on phones
   and has an invisible 44 px tap layer on desktop.
- `docs/scope.md`: the Dec 10 exception line updated with Lance's Dec 11 decision; a takeaway line added.

## Tests (first, watched red)
- Units: `aboutPercent.test.ts` +4 (wholePercent, label); `chartTakeaway.test.ts` 12 (flat, climbing, starts at $0,
  drop, job, late stipend, unknowns, 2 and 3 programs, the seed's demo trio, digits-on-screen and no-ranking).
- e2e: new `e2e/chart-read.spec.ts` (takeaway under the chart, 2 and 3 programs, popover steps, Escape/Close/focus,
  keyboard, 44 px, AA light/dark at 390 and 1280). Red against production (14 failed), then green.
- Existing tests changed (Lance OK'd, Dec 11: "Yes, change them" + "Remove the tip"):
  - `e2e/chart-percent.spec.ts`: rewritten. "Closed by default: no percent on screen" → the visible label checks; the
    tip's hover/keyboard/tap/one-at-a-time/tip-contrast tests are replaced (the tip is gone); "the Where it led box is
    not a tab stop" → it is a tab stop again. Reason: the percent is now on screen, and the tip is removed.
  - `e2e/u49-compare-dash.spec.ts:42`: "no % in the boxes" now allows only Where it led's "(N%)", and checks Pay now and
    Projected Year 1 have none. Reason: same decision.
  - `e2e/r2-compare.spec.ts:153` unchanged (it checks the Program details tiles, not the dash).
- The first-screen chart checks (`compare-demo.spec.ts:128`, `demo-polish.spec.ts:81`, ≥ 200 px at 1280×800) pass
  unchanged.

## Note for PR #92 (hallmark fixes)
Both PRs touch `CompareDash.tsx`; #92 also edits `PercentTip.tsx` (44 px), which this branch deletes. Whichever merges
second needs a small rebase: keep the visible label, drop the PercentTip change.

## Fresh review (Dec 11): 1 HIGH, 3 MEDIUM, all fixed tests first
- HIGH: a $0 training whose later months are unknown (e.g. hidden) read "stays at $0". Now: "starts at $0. Its pay
  isn't known after Month 6." "Stays at $0" only when the whole line is known.
- MEDIUM: a line that stops early read "stays about flat" (seed's Next Level Tech). Now it adds "Its pay isn't known
  after Month 6."
- MEDIUM: pay known only after the program (stipend unknown) missed "if hired" and hid the unknown start. Now:
  "X's pay isn't known before Month 7. It pays from Month 7 and stays about flat, if hired."
- MEDIUM: the popover's label wasn't announced; it now has role="dialog" (aria-labelledby kept). e2e checks the named dialog.
- LOW fixed: dollars are compared rounded everywhere (under 50 cents is $0). LOW noted: only the first change is
  described (a spike then a fall names the spike); program length is rebuilt from effort.weeks (exact today, since
  the rounding error is under half a day).
- My own new test 7 (this branch) changed its wording to the honest one; 4 new unit cases (7b–7e); the digits check now
  also runs on the seed's hidden pair.

## Checks
- Units 2176/2176, tsc, lint, build. Full local e2e (port 3005): 455 passed, 20 skipped, 0 failed (fewer than before
  because the tip's tests were removed).
- Screenshots: `docs/design/chart-read/compare-first-screen-1280x800-{light,dark}.png`,
  `compare-first-screen-390x844-{light,dark}.png`, `compare-chart-takeaway-{1280,390}-{light,dark}.png`,
  `compare-how-to-{1280,390}-{light,dark}.png`.
- PR #94. Preview smoke once (`SMOKE_REQUIRE_ARI=1`, 2 workers) on
  https://reroute-git-b-chart-read-lance-codes-1.vercel.app at `f99c1e9`: 455 passed, 20 skipped, 0 failed; no retests
  needed. STOPPED before merge.

## Merge with main after #92 shipped (Dec 11)
- `src/components/PercentTip.tsx`: #92 edited it (44 px), this branch deletes it. Resolved: it stays deleted (Lance:
  "the tip stays removed"). `docs/prompt-log.md`: both entries kept.
- `e2e/hallmark-fixes.spec.ts` item 3 (from #92) sized the X of Y figures as the tip's buttons (≥ 44 px). With the
  tip removed they're plain text with nothing to tap, so those three lines now check that the figures read
  "X of Y (N%)" and hold no button or link. Reason: Lance's "Remove the tip" (Dec 11) covers the tip's tests.
- After the merge: units 2215/2215, tsc, lint, build. Full local e2e: 487 passed, 23 skipped, 1 failed: 
  `ari-signed-in.spec.ts:14`, "smoke user over today's limit" (the local Ari daily quota, the same as on #92's local
  run; prod's smoke passed it).
- Preview smoke after the merge (`dba29db`, `SMOKE_REQUIRE_ARI=1`, 2 workers). First run: 258 passed, 230 failed. 229
  of the failures were `net::ERR_INTERNET_DISCONNECTED` (this machine lost its connection mid-run), and the other was
  a Home click that didn't navigate as the connection dropped. That run was void. Rerun once the network was back:
  488 passed, 23 skipped, 0 failed. STOPPED before merging #94.

## Shipped (Dec 11)
- Lance accepted #94 (HQ checked the preview in his Chrome: labels, takeaway, How to read this) and the voided smoke
  run, and said ship it. The branch was already up to date with main. PR #94 merged with a merge commit: `53893d2`.
- Prod deploy confirmed (reroutenav.com's Compare page has the takeaway). From a clean origin/main checkout
  (b-log-94): network up, no other lane's smoke running.
- Full prod smoke (`SMOKE_REQUIRE_ARI=1`, 2 workers): 488 passed, 23 skipped, 0 failed; no network drops, no retests.
  It finished at 23:20 Pacific (still Dec 11), so the tag is `demo-safe-2026-12-11c` → `53893d2`.

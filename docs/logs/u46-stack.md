# U46 real stacking (Tue Dec 8)

**Task (Lance):** Build my stack adds the first program's in-program pay to the second's while they overlap (it was a hand-off), the screen says it plainly, and Compare gets "Stack these". Branch `c-u46-stack` from `origin/c-u40-routes-stack` (PR #63, not merged), with origin/main merged in (no conflicts; it includes #65, /ari). No database changes or new packages. PathBuilder, AskOutside, AskAriPanel, AppShell, the landing page and /navigator are untouched; CompareView has only the new button.

## Part 1, the math (tests first, own commits)
- **One shared length rule:**
  - `src/lib/projection/programLength.ts` has `programLengthMonths`: days over 365/12, rounded up; a job is `"job"`; missing or under one day is `null`.
  - `projectPath` now calls it instead of its inline copy. Its results are unchanged: 98 projection tests stayed green.
- **`combineStack(a, b, paths, lengths?)`:** from B's start month, while A is still inside its own program length (A's start + length − 1), A's program pay for that month is added to B's, separately for low, mid and high.
  - Only A's in-program months are added. A's after-program job projection never is, so expected job pay is never counted twice.
  - If either side is unknown that month, the month is unknown, and the Year 1 totals then stay unknown.
  - A job, an unknown length, or no lengths given keep today's hand-off, with the note "Reroute counts the first one's pay until the second starts."
  - An overlap month carries `alsoFrom`.
  - The result adds `overlap`, `aEnds` and `bEnds`, each a month, "job" or "unknown".
  - **Every existing combineStack test and number is unchanged.** `combineStack.test.ts` was not touched, and all 11 pass.
- **Tests** (`stackOverlap.test.ts`, 15): no overlap (same as today), one month, several months, A ending mid-month, A a job, unknown length, unknown pay, $0 training, low/mid/high, totals, B after A, A running past Month 12, and the seed example.

## The example (CashOut Crew from Month 1, Peer Support Specialist Scholarship from Month 2), checked by hand
- **CashOut Crew:** 56 days is 2 months, so it ends in Month 2. $22–$28/hr has a $25 midpoint; × 35 hrs/week ÷ 7 = $125 a day.
  - Month 1 is 30.42 days, so $3,802.
  - Month 2 is the remaining 25.58 days, so $3,198 (the 56-day total is $7,000).
- **Peer Support:** a TRAINING program of 182 days is 6 months, from Month 2 to Month 7, all at $0.
  - After it: 7 of 8 got a job × 40 hrs × 4.345 weeks × $26 (the midpoint of $24–$28) = $3,954 a month.
- **Months:**

| Month | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Amount | $3,802 | $3,198 | $0 | $0 | $0 | $0 | $0 | $3,954 | $3,954 | $3,954 | $3,954 | $3,954 |

  - Month 2 is the overlap: $3,198 + $0.
  - CashOut's own $493 after-program projection in Month 3 is not added, as the rule says.
- **Year 1:** $26,771. Months at $0: 5. First paid month: Month 1. Together, about 58 hours a week (35 + 23.1).

## Part 2, the screen
- When each ends, e.g. "CashOut Crew ends in Month 2." A job says "Ongoing."; an unknown end says "end month not listed."
- **Overlap:**
  - "Month 2: both programs at once. Check that the schedules fit." It never says they fit or don't.
  - "Together, about N hours a week." appears only when both are known.
- **$0 months:** "Months 3–7: $0 while you train. Plan for this stretch." A $0 month outside training reads "$0. Plan for this stretch." Unknown months are never called $0.
- **After training:** "After training, the amounts are a projection based on what people reported: who got a job and what it paid. It isn't a paycheck."
- **Overlap months:** the "who pays" line and the table name both programs. "takes over" becomes "starts in Month N, while … is still running." The legend says the line marks where the second "starts".
- **Example:** Try an example is now CashOut Crew from Month 1 plus Peer Support from Month 2. The line "Example: the check now, plus training that can lead to a job. It's your call." shows next to the button, and on the result when it's the example.

## Part 3, "Stack these" on Compare
- An outline button (`.lift`) beside "Ask Ari about these", which stays the amber main button. It opens `/stack?ids=…` with the picked programs. The chart is still on the first screen at 1280×800 (`demo-polish.spec.ts` passes).
- **Two picked:** both load. The first starts in Month 1 and the second the month after the first ends, or Month 4 if that's unknown (`stackFromIds`, `secondStart`), never past 12.
- **Swap** puts the second first, with the start months worked out the same way.
- **Three picked:** a "Choose two to stack" box with the three; they're kept in Compare's order.
- **Ignored ids:** unknown, retired (not offered) and repeated ids.
- **Saving:** a stack arriving this way is shown but not saved. Only a change by the person (Swap, a pick, a select) saves it, so an earlier saved stack isn't overwritten.

## Tests
- **Changed with Lance's approval** (each reason is also a comment at the change):
  - `u36Picks.test.ts`: the example test, "two different real, active programs, not the demo trio", now checks exactly the pair Lance chose, which is in the demo trio.
  - `e2e/u36-stack-detail.spec.ts`:
    - The example's programs, months and sentence now use the new pair.
    - In overlap months "takes over" became "starts in Month N, while…". The two "hand-off sentence shows" checks accept either wording.
  - `e2e/u40-routes-stack.spec.ts`: the "who pays" and link checks now name the new example pair.
  - `u40Helpers.test.ts`: new overlap case only (from #63's own tests); nothing changed.
- **New:**
  - `programLength.test.ts` (3).
  - `stackOverlap.test.ts` (15).
  - `stackWords.test.ts` (17): ends, overlap, $0 stretches, the projection note, hand-off wording, the example, `/stack?ids` rules.
  - `e2e/u46-stack.spec.ts` (8, at 390 and 1280): the example's words, both names in overlap; `/stack?ids` pair not saved until Swap; choose two of three with bad and repeated ids ignored; Compare's Stack these.
- **Results:**
  - vitest: 1709 passing · tsc · lint · build clean.
  - Stack, routes and compare specs (`u46-stack`, `stack`, `u36-stack-detail`, `u40-routes-stack`, `routes`, `compare-demo`, `compare-layout`, `demo-polish`): 67 passed.

**Screenshots (outside the repo):** `/Users/lancegonzalez/Projects/reroute-u46-screenshots/` has the example's full result, the choose-two box and Compare with "Stack these", at 390 and 1280.

**Reviewer (fresh, task text verbatim, money math checked by hand):** no high. The reviewer worked out the example month by month (CashOut Crew $125 a day, 2-month length; Peer Support's 7 of 8 × 152.08 paid hours a month × $26 midpoint) and ran the code on the seed data: every low, mid and high matches, and Year 1 is 2,677,085¢ = $26,771. No double counting; CashOut's job projection is never added. `combineStack.test.ts` is unchanged, and the `projectPath` refactor gives the same results.
- **Medium, Lance's call:**
  - The second card's label still reads "Second program (takes over)" even in an overlap. Rewording it means changing the tests that find the field by that name (`stack.spec`, `u36-stack-detail`, `u46-stack`), and the label isn't specific to an overlap month, so it is left as is.
  - In `u36Picks.test.ts`, "not the demo trio" became "exactly Lance's pair" (which is in the trio). It's a rule about the old pair, so Lance should OK it.
- **Low, noted:**
  - Reloading a `/stack?ids=` link shows the link's pair again (the saved edit is kept, just not shown while `?ids` stays in the URL).
  - `secondStart` clamps to Month 12 for a first program of 12+ months.
  - After choosing two of three, the chooser closes; reload to choose again.
  - A late first payment landing after a program's length isn't added in an overlap; the hand-off already drops it, and no seed program does this.
- **Fixed:** the log and the PROGRESS line (this entry).
- **Confirmed locally:** `compare-demo.spec.ts` (chart on the first screen) and no sideways scroll at 390 px, in the 67 passing specs.

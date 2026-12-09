# R2 Compare: round 2, part B (Tue Dec 8, 2026)

**Prompt (Lance):** branch `b-r2-compare` from `origin/main`. Tests first.
- Keep the same numbers, words, chart colors and Sample data labels.
- No ranking, winner, percent or red/green. No database changes.
- Don't touch Browse, the Ari page or Build my stack.

The five changes asked for:
1. More room under the buttons, and a quiet Remove.
2. Chart: tinted effort pills, lighter gridlines, and a hover note that stays off the labels.
3. A row of people under "Where it led".
4. Rename the fold "Program details: length, requirements, who verified", with one tile per program.
5. Keep the boxes and the Path Builder title fully visible at 1024×640.

Then: AA in light and dark at 390 and 1280, a fresh reviewer, push, a PR to main, and no merge.

## What changed

1. **Header**
   - The section gap is now `gap-4 sm:gap-6`. That leaves 16 px of clear space between the Ask Ari / Stack these pills and the chips. It was about 4 px on wide screens, because the pills overflow their row by 8 px.
   - **Remove** is now small and quiet: a 14 px X icon, "Remove" in regular weight and `text-muted-foreground`, turning to foreground on hover.
   - It keeps its 44×44 px tap area and the name "Remove {program}".
2. **Chart** (`PathChart.tsx`)
   - Each effort pill is a card-colored base with a tint of the path's color on top: 16% opacity, the same as its band. The pill keeps its path-colored edge and the word.
   - The inner gridlines are at 50% opacity. The $0 line is unchanged.
   - The hover note is clamped to the plot's right edge, so it never covers the program labels. This is `placeTooltip`'s new `rightLimit` (unit tests 5–7).
3. **Where it led** (`compareDash.ts`, `CompareDash.tsx`)
   - Under each "X of Y" there are Y small people. X of them are filled in the program's chart color and the rest are outlines in the same color, so fill versus outline carries the meaning, not color.
   - The box gains one line: "Each person is one approved report."
   - The people are `aria-hidden`. Screen readers keep "X of Y got a job within 90 days of leaving".
   - Too few reports: no people, and "Not enough reports yet."
   - **Interpretation (flag):** one person per *counted* answer (Y), not per approved report. Unknown answers are left out of Y (scope.md), and an empty person would read as "no". So the row always matches "X of Y".
     - Example: CHW Fellowship has 10 approved reports, 3 of them unknown, so it shows "5 of 7" and 7 people.
     - Unit test 2.
4. **Fold** (`CompareView.tsx`)
   - The bar reads "Program details: length, requirements, who verified". It is full width, has no default marker, and has a chevron that flips instantly (`transition-none`, no new motion).
   - Inside is one tile per program: an `h3` with its chart marker, then a `dl` with Pay, Where it led (with Most recent exit), Verified by, Duration, Area and Effort. The "if hired" note now sits after the effort text.
   - The existing footnote stays under the tiles. All the cells use the existing `Cell` wording.
   - `EffortRows` was removed; its content moved into the tiles.
   - The projection-failure message now points to the new name: "You can still open Program details below."
5. **Fit**
   - 1280×800: 211 px of chart (needs 200). The Where it led box fits the icons, so nothing had to move under the chart.
   - 1024×640 with the sidebar closed: the boxes end at 545 px.
   - `demo-polish` and `compare-demo` pass.

`globals.css` was not touched.

## Tests

**New unit tests: `src/lib/__tests__/r2Compare.test.ts`**
- 1–4: the people row and the legend.
- 5–7: the tooltip's right limit.
- Watched them fail first (5 red), then go green.

**New e2e: `e2e/r2-compare.spec.ts`** (11 tests)
- Header room and Remove's look.
- The people row at 390 and 1280.
- Too few reports.
- Pill tint, gridlines, and no hover note over a label.
- The fold bar and tiles.
- AA in light and dark at 390 and 1280. This covers the chips, the three boxes and the open fold (text 4.5:1, people icons 3:1), and the pill word against its tint (4.5:1).
- All 11 failed against the old code first.

The new helper `e2e/helpers/contrast.ts` uses the same method as `release2-contrast.spec.ts`, plus a stroke check for unfilled icons.

**Approved test changes (same strength or stronger):**
- `e2e/smoke.spec.ts`: opens the fold by its new name. Each program's own tile must hold its "X of Y got a job" count, in order. Before, the three counts were checked anywhere in one section.
- `e2e/u49-compare-dash.spec.ts`: the new fold name. The row headings became tile labels (`dt`). Before opening, they are hidden. After opening, each label appears 3 times and all are visible.
- `src/lib/__tests__/stateMessages.test.ts`: the failure message's new fold name.

**Reference screenshots**
- Files: `docs/design/references/r2-compare/compare-{light,dark}-{390,1280}.png`.
- The spec saves them only when `R2_SHOTS=1` (reviewer LOW), so normal runs leave the tree clean.

## Checks

- tsc and lint clean. Vitest: **1,895 passed**. Build OK.
- Affected specs on a local production build (port 3005, 2 workers): **178 passed, 1 skipped, 0 failed**.
- The run covered every spec that visits /compare or the chart, including smoke, demo-polish, compare-demo, release2-contrast and keyboard-motion.

## Fresh reviewer

No HIGH flags. Nothing was lost from the fold, no test was weakened, and the tooltip limit holds at every chart scale.

Fixed:
- LOW: the screenshots are now saved only on request.

Left for Lance:
- **MEDIUM: the people row has no ceiling.** Seed data has Y ≤ 11 (one line). With many real reports (Y around 60) the row wraps to several lines, the box grows, and the 200 px chart rule could break. Option: above some number (24?), show the words only.
- **LOW: legend wording.** "Each person is one approved report." is a little broad, since unknown answers aren't drawn. Keep it, or say "one approved report with a known answer"?
- The fold's name says "requirements", but the comparison has no requirements row. The only requirements shown are the pay line's "(conditions apply)". Existing data only, so nothing was added.

## Lance's decisions (Dec 9)

**Prompt (Lance):**
1. "Where it led": if more than 24 people would show (reports with a known answer), show words only (for example "7 of 31"), with no icons. 24 or fewer keep the icons.
2. Legend: "Each person is one report with a known answer."
3. Rename the fold "Program details: pay, length, who verified".

Lance approved updating the tests that check these strings. Add a test for the 24/25 cutoff.

**Changes**
- `compareDash.ts`: `MAX_PEOPLE = 24`. Above it the item keeps "X of Y" and the screen-reader words, with `people: null`.
- The legend uses the new words, and it is left out when no program in the box shows people. A legend with nothing to explain would confuse; I added this (test 11).
- The fold bar uses the new name. The projection-failure message still says "Program details", so it is unchanged.

**Tests (tests first: 3 red, then green)**
- `r2Compare.test.ts`:
  - Test 4 now expects the new legend.
  - New tests: 8 (24 known answers → 24 people), 9 (25 → words only), 10 ("7 of 31", words only), 11 (no people → no legend).
- **Reason for the string updates (Lance approved, Dec 9):** the fold name in `smoke.spec.ts`, `u49-compare-dash.spec.ts`, `r2-compare.spec.ts` and the `stateMessages.test.ts` comment, and the legend in `r2-compare.spec.ts`. Only the strings changed; every assertion is the same.

**Layout fix (found by the specs)**
- The longer legend wraps to 2 lines in the box at 1280. The first run had 193.75 px of chart, and `compare-demo` and `demo-polish` failed, needing 200.
- Fix, with no change to words or sizes: in rows that have people, the program name wraps inside its own column, and the figure and people column doesn't shrink (`flex-nowrap`, `shrink-0`). The last row ("Peer Support Specialist Scholarship") no longer drops its figure to a second line.
- Back to **211 px** of chart at 1280×800. At 1024×640 the boxes end at 546 px.

**Checks**
- tsc and lint clean. Vitest **1,899 passed**. Build OK.
- Affected specs on a local production build (2 workers): **178 passed, 1 skipped, 0 failed**.
- Reference screenshots refreshed (`R2_SHOTS=1`).

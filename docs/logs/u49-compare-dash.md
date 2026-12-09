# U49: Compare dashboard (Tue Dec 8, 2026, W12): STOPPED, closest version shown

**Prompt (Lance):** Branch `b-u49-compare-dash` from `origin/b-u44-ari-simple`, then merge `origin/c-u46-stack` (merged clean: 8b44c68).
- Replace the three summary boxes above the chart with "Pay now", "Where it led", "Projected Year 1". Each lists every picked program in the same order, with its color marker and one big number from the existing code.
- Where it led keeps counts. Too few reports: "Not enough reports yet." Unknown is never $0. Year 1 says it's a projection; jobs keep "if hired".
- Then the chart. The detail cards and effort rows fold under "See all the details". Ask another AI, Ask Ari and Stack these stay visible.
- No ranking, winner, percent or red/green. Boxes lift with a soft glow on hover and focus; none with Reduce Motion.
- Keep the chart's 200 px on the first screen at 1280×800. If it can't fit, STOP and show the closest version.

## Why it stopped

The new boxes fit Lance's 200 px rule, but not the stricter goal already in the tests. Changing that goal isn't one of the approved test changes ("Anything else: STOP and ask").

- `e2e/compare-demo.spec.ts` (U32): **200 px at 1280×800**. The new version gives **207 px**: passes.
- `e2e/demo-polish.spec.ts` (U35, Lance's goal): **300 px at 1280×800** and **120 px at 1024×640 with the sidebar collapsed**. The new version gives **207 px** and **10 px**: both fail. The old one-line boxes gave 323 px and about 126 px.
- 390 px: the chart starts below the first screen (it did before too: the chips and buttons stack).

Each box lists all three programs, so the boxes are about 180 px tall instead of 62 px. That alone uses up the 300 px goal's room at 1280. At 1024×640 nothing three programs tall can fit above the chart with 120 px to spare.

## What is built (committed on the branch, not a PR)

- `src/lib/compareDash.ts` (tests first: `src/lib/__tests__/u49CompareDash.test.ts`, 9, red then green). Only existing numbers:
  - Pay now: the comparison's `formatPay` line.
  - Where it led: "X of Y" from the outcome summary, with "got a job within 90 days". Hidden or incomplete evidence shows "Not enough reports yet." (the same rule as the outcome card).
  - Projected Year 1: the long view's `year1Total` (Months 1–12), or "Not enough info". Jobs get "(if hired)", and the note is `PROJECTION_LABEL`.
  - Markers use the chart's path index. Every program is listed in the comparison's order.
  - No %, best, winner or most.
- `src/components/CompareDash.tsx`: three boxes inside the Path Builder, where the "Most …" row was.
  - Each line has the name with the chart's marker (color plus shape) on the left and the big figure (18 px, bold, tabular) on the right. It wraps when the line is too long.
  - "Got a job within 90 days" shows once under the title. Each line keeps the whole phrase for screen readers.
  - Neutral colors only.
  - Each box is a focusable group (`tabIndex=0`) that lifts 2 px with the soft lift shadow on hover and keyboard focus, `motion-safe` only.
  - Vertical padding is 8 px, the same as the old summary boxes. With 12 px the chart got 190–197 px.
- `PathBuilder.tsx`:
  - It takes the boxes as a `summary` slot.
  - The `dl` summary row is gone (`summaryItems` is still in `summaryText.ts`, but nothing uses it now).
  - `EffortRows` is exported and moved out.
- `CompareView.tsx`:
  - "See all the details" (`<details>`, closed) holds the Pay, Where it led, Verified by, Duration and Area cards, plus a new "Effort" section with the effort rows.
  - Change programs, Ask another AI, Ask Ari about these and Stack these stay outside the fold.
- Checks: tsc and lint clean, Vitest 1,730 passed.
  - The e2e suite was **not** run to the end. Tests that read the old summary row (`demo-polish`, `compare-layout`) or the effort rows and detail cards without opening the fold would fail. They wait for Lance's answer on the goal.
  - Not reviewed yet: the fresh reviewer runs once the layout is decided.

Screenshots: `docs/design/references/u49/`: `compare-first-screen-{1280,1024,390}.png` and `compare-details-open-{1280,390}.png`.

## Options for Lance

1. **Keep this layout and lower the U35 goals** to 200 px at 1280×800 (Lance's U49 number) and about 0 px at 1024×640 collapsed (the chart then starts just below the fold). Needs Lance's OK to change `demo-polish`.
2. **Compact boxes:** each box shows only the markers and figures in one row (no names, with names for screen readers), about 70 px tall. That keeps 300 px and 120 px. But it leans on the marker shapes to say which program is which, and the design system says meaning is never by color alone (shape plus color is allowed, but names are clearer).
3. **Boxes below the chart:** the chart keeps its place (323 px), and the three boxes sit right under it, above the fold.

## Finished (Lance, Dec 8: option 1, boxes above the chart)

Waited for tag `demo-safe-2026-12-08f` before any build or browser test. It appeared at 17:40 (on main 52ce638).

**Lance's decisions:**
- **demo-polish goals changed (approved; reason: "I chose numbers first"):**
  - At 1280×800: at least 200 px of chart (was 300).
  - At 1024×640 with the sidebar closed: the Path Builder title and all three boxes fully visible (was 120 px of chart).
  - The old summary-card checks now check the new boxes: titles, every program listed, "(if hired)", 14 px labels and 16 px+ figures.
- **Build my stack:** "Second program (takes over)" → "Second program". The tests that find it by name were updated: `stack`, `u36-stack-detail`, `u46-stack`. They now use `exact: true`.

**Other changes since the stop:**
- The Year 1 note is now "Months 1 to 12, projected from sample data".
  - It was the full `PROJECTION_LABEL`, which then showed twice on screen. The smoke test expects exactly one visible "Projection from sample data — not a promise".
  - The chart right below still carries that label, and the box still says it's a projection.
- The box lift uses `transition-[translate,box-shadow]`: Tailwind v4's translate utilities set the CSS `translate` property, not `transform`.
- `smoke` (approved: opening "See all the details" first) opens the fold, then checks the "Where it led" row inside `details section`. The box above the chart also has a "Where it led" heading.
- `compare-layout` (approved: the old summary boxes): checks the three new box titles instead of "Most …". The "(if hired)" check is unchanged.
- New `e2e/u49-compare-dash.spec.ts` (6):
  - At 390 and 1280: the boxes, every program in order with the chart's marker fills, the figures, no %/best/most, neutral classes, the order (boxes, chart, closed fold), Ask another AI, Ask Ari and Stack these visible, no sideways scroll.
  - Too few reports.
  - The fold opens to the cards and effort rows.
  - Keyboard focus lifts the box (translate −2 px plus shadow).
  - Reduce Motion: no translate.

**Measured:** 207 px of chart at 1280×800. At 1024×640 (sidebar collapsed) the title and all three boxes are fully visible.

**Checks:**
- tsc and lint clean, build OK, Vitest 1,730 passed.
- Local Playwright:
  - First run: 190 passed, 1 skipped, 3 failed.
    - `ari-signed-in` hit the local daily limit (accepted).
    - `smoke` saw the duplicate projection label (fixed in the app, see above).
    - My new focus test used programmatic focus, so `:focus-visible` didn't apply; it now Tabs. It also read `transform` instead of `translate` (fixed). That made the Reduce Motion check vacuous, so it now checks both.
  - Final run: **192 passed, 1 skipped, 1 failed** (`ari-signed-in`: "smoke user over today's limit", accepted).

Screenshots refreshed in `docs/design/references/u49/`.

**Fresh reviewer:** no HIGH flags. All changed tests are inside the approved categories. Fixed:
- MEDIUM: the box wording dropped "of leaving". It is now "Got a job within 90 days of leaving" (the note and each line's screen-reader text).
- MEDIUM: a failed projection read as missing data. The Year 1 box now says "Not available right now" (not "Not enough info").
- LOW: unit test 6 now pins a literal figure (CashOut Crew, $11,930).
- After the fixes: the Compare, stack and smoke specs pass, 64 of 64.

Left for Lance:
- **Outcome evidence on the first screen.** Scope says outcome evidence shows source, verification, count and date. The box shows the count. The date ("Most recent exit"), the verifier and "unknown answers aren't counted as no" are inside "See all the details". Is the folded reading OK, or should the box get one more line? That would cost about 20 px of chart (207 → about 187 at 1280×800, under the 200 goal).
- When the projection fails, the message still says "The comparison below still works", but the comparison is now folded. `stateMessages.test.ts` pins that sentence, so I didn't change it.
- `summaryItems` (`src/lib/pathChart/summaryText.ts`) is now unused, but its unit tests still run. Removing it would delete tests, so I left it.
- The three boxes add three Tab stops (for the focus lift Lance asked for).
- Removed from the first screen by design: the "Most …" summary, including Year 5 / long-term (still in the chart), plus the effort rows and the outcome footnote (now in the fold).

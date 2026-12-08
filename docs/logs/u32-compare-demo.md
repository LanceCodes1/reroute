# U32: Compare demo-ready on a projector (Mon Dec 7, 2026, W12, Lane B)

**Prompt (Lance):** Branch `u32-compare-demo` from the latest origin/main and cherry-pick d9e1338 (docs only, Lane A's log). Layout and text size only: no changes to numbers, chart colors, fonts, Ari logic or other pages. DESIGN-SYSTEM.md is the boss. Existing tests are not changed.
1. Path Builder chart: every label shows at 12 px or more on screen, and axis numbers and path names at 13 px or more, at 390 and 1280. No overlapping or cut-off labels, no sideways page scroll. Check the demo trio and the 3 longest names.
2. First screen at 1280×800: the back link and "Comparing 3 programs" on one line, the three demo-trio chips on one row, 44 px tap targets, and the chart's title plus at least 200 px of chart without scrolling.
3. A "Jump to Ari" link near the top. Keyboard focus moves to the Ask Ari panel, the heading isn't hidden, and Reduce Motion is respected. Reuse the nav's target if it has one.

**Cherry-pick:** d9e1338 touched only `docs/logs/u31c-ari-deadline.md`, so it was applied (3d4e4b4).

**Nav check:** the sidebar's and bottom nav's "Ask Ari" links go to `/compare?ids=…` with no `#` target, so there was no target to reuse. A new one was added (`#ask-ari` on the panel's heading). The nav links are unchanged (other pages are out of scope).

**What changed:**
- `src/components/PathChart.tsx`:
  - The chart never draws narrower than 900 px (before: 780). On phones it already scrolls sideways inside its own box. Its scale is therefore never below 900/960.
  - Fonts in the viewBox: 14 for money and month labels and path names; 13 for captions, axis titles, "Stops", the "if hired" note, effort badges and "Not enough info" (before: 10 to 12).
  - Margins widened (left 96, right 202, top 30). The name line height is 17 and the badges are 20 tall and wider.
  - The name labels may also use the top margin, so three tall blocks still fit.
  - Narrow "Not enough info" labels are spaced 18 apart and never sit left of x = 9 (reviewer flag). Colors, timing and every number are unchanged.
- `src/components/CompareView.tsx`:
  - One header row: "← All programs", "Comparing 3 programs", and "Jump to Ari" on the right.
  - The links have a 44 px tap area that overflows the one-line row (`-my-3`). When the row wraps on a phone, `gap-y-6` keeps the tap areas from overlapping.
  - Chips are `flex-1` with a 16 rem minimum, so three share a row at 1280. A long name wraps inside its chip and is never cut.
- `src/components/JumpToAri.tsx` (new):
  - On click it scrolls the Ask Ari heading into view (smooth, or instant under Reduce Motion) and focuses it.
  - Without JavaScript it is a plain `#ask-ari` link.
- `src/components/AskAriPanel.tsx`: the heading has `id="ask-ari"`, `tabIndex={-1}` and `scroll-mt-6`, and the section is labelled by it. Ari logic is untouched.

**Measured on screen (font size × the SVG's scale), production build, localhost:**

| | smallest label | axis numbers | path names | chart visible on first screen |
|---|---|---|---|---|
| before, 390 (trio / longest) | 8.9 / 8.1 px | 8.9 | 9.8 | n/a (chart below the fold) |
| after, 390 | 12.2 px | 13.1 | 13.1 | n/a |
| before, 1280×800 trio | 10.8 px | 10.8 | 11.8 | 123 px |
| after, 1280×800 trio | 12.8 px | 13.7 | 13.7 | **209 px**, Path Builder title fully visible |
| after, 1280×800 longest | 12.8 px | 13.7 | 13.7 | 151 px (a notes box sits above the chips) |

No page scrolls sideways at either width.

**Tests (red, then green):** `e2e/compare-demo.spec.ts` (8). All 8 failed before the change (labels too small, header on two lines, no jump link) and all pass after.
- Chart label sizes, overlaps, clipping, badge overflow and no ellipsis: trio and longest names, at 390 and 1280.
- The 1280×800 first screen.
- Jump to Ari by keyboard at 390 and 1280: focus lands on the heading, which is in view and above the bottom nav, and the script handled the jump (no `#` in the URL).
- Reduce Motion: the heading is in view at once.

No existing test was changed.

**Checks:**
- tsc clean, lint clean, build OK.
- Vitest: 81 files and 1,297 tests passed.
- Playwright on the production build (localhost): 76 passed, 1 skipped (the navigator CRUD spec, opt-in).
- On `next dev`, keyboard-motion fails on every page because of Next's dev overlay (`NEXTJS-PORTAL`). This is not a production issue.

**Fresh reviewer:** no HIGH flags. Fixed: the "Not enough info" clamp, and the jump test now proves the script path ran. Left for Lance:
- MEDIUM: between about 960 and 1200 px wide (for example a 1024×768 projector), the chart box is narrower than 900 px. The chart then scrolls inside its box and the path names on the right are hidden until scrolled. At 1280 there are only 42 px to spare (110% zoom brings the scroll back).
  - Option: keep 780 and use bigger viewBox fonts. Labels would then show at about 15 to 16 px at 1280, which is above DESIGN-SYSTEM's 12 to 14 range for chart labels. Lance decides.
- MEDIUM: two narrow single-month gaps on adjacent months from different paths could put their "Not enough info" labels near each other. No sample data does this today.
- LOW:
  - The Reduce Motion test has no negative control.
  - The header row sits inside the section labelled "Comparing 3 programs".
  - Names are wrapped at 19 characters, not by measured width.
  - Jump to Ari is semibold and always underlined, while the back link next to it is underlined on hover.

**Screenshots:** `docs/design/references/u32/`: before and after first screens at 390 and 1280 (trio and longest names), plus close-ups of the after chart at 1280.

**Preview smoke** (SMOKE_REQUIRE_ARI=1, PR #50, 5110f6b, reroute-git-u32-compare-demo preview): **76 passed, 1 skipped, 0 failed** (1.3 min). The skip is navigator CRUD (`E2E_NAVIGATOR` not set). The signed-in Ari test got Ari's take (9.8 s). All 8 new `compare-demo` specs passed on the preview. Not merged: waiting for Lance.

## Follow-up (Dec 7, Lance): chart min width back to 780, bigger text

**Prompt:** put the chart's minimum width back to 780 px and raise the text instead. Lance approved chart labels above 14 px on wide screens, up to 16 px, and asked for that exception in DESIGN-SYSTEM.md. Why: he may zoom to 125% on a projector, and the path names must not scroll out of view. Update only the U32 spec, red then green.

**Spec first:**
- New checks:
  - no scroll inside the chart, and path names fully in view, at 1280×800, 1164×727 (110%) and 1024×640 (125%, sidebar collapsed)
  - label sizes at 390, 1024, 1164 and 1280
  - a 16 px upper limit
- Red result: the 4 zoomed cases failed (the chart box was 858 and 878 px against a 900 px chart).

**What changed in `PathChart.tsx`:**
- The chart's minimum width is 780 again, plus a 950 px maximum so labels can't pass 16 px, even at a larger browser text size (reviewer flag).
- ViewBox fonts are 16.15 (money and month labels, path names) and 15 (everything else).
- Margins and spacing grew to match: left 108, right 222, top 34, plot 268, name line height 20 and badge height 22. The chart is a little taller as a result.
- The top of the chart doesn't move, so the first screen is unchanged.

**Other changes:**
- `DESIGN-SYSTEM.md` section 2: the exception, with the measured sizes.
- Spec: the 1024 tests wait for the sidebar to collapse after hydration (reviewer flag).

**Measured on screen (production build):**

| screen | chart | inside scroll | small labels | axis numbers / names |
|---|---|---|---|---|
| 390×844 | 780 px | yes (phone, by design) | 12.2 px | 13.1 px |
| 1024×640, sidebar collapsed | 878 px | no | 13.7 px | 14.8 px |
| 1164×727 | 858 px | no | 13.4 px | 14.4 px |
| 1280×800 | 942 px | no | 14.7 px | 15.8 px |

- On the 1280×800 first screen, the demo trio still shows the Path Builder title plus 209 px of chart.
- With the sidebar open at 1024, the chart box is 718 px, so the chart scrolls inside it. That is not a case Lance asked for.

**Checks:**
- tsc and lint clean, build OK, Vitest 1,297 passed.
- Playwright on the local production build: 86 passed, 1 skipped (navigator CRUD). This includes 18 compare-demo tests.

**Fresh reviewer:** no HIGH or MEDIUM flags. Fixed: the px width cap, the sidebar hydration wait, and the rounding in the comment. Open LOW flags:
- The worst case (three 3-line names, each with "if hired") fits with 0 spare room.
- Narrow "Not enough info" labels from two paths in neighbouring months can overlap. This was already the case before U32, and no sample data does it.
- An all-caps 19-character name line would be within about 6 units of the chart edge.

**Screenshots:** `references/u32/after-*`: first screens at 390, 1024, 1164 and 1280, and chart close-ups at 1024, 1164 and 1280, for the trio and the longest names.

**Follow-up preview smoke** (SMOKE_REQUIRE_ARI=1, PR #50, 6206ecc):
- Result: **85 passed, 1 skipped, 1 failed** (1.5 min).
  - The failure: `ari-signed-in` got the backup answer instead of Ari's take, once. The reason code isn't visible without the Vercel logs.
  - The skip is navigator CRUD.
- The same spec alone, run twice right after: passed both times (Ari's take in 8.7 s and 10.5 s).
- All 18 compare-demo specs passed on the preview.
- This follow-up didn't touch Ari code.
- Not merged: waiting for Lance.

**Shipped (Lance, "ship it", Dec 7):**
- PR #50 merged with a merge commit (503477d).
- PR #51's branch was updated from main on GitHub; Vercel was green. #51 merged (c6ff2c7). Neither PR conflicted.
- Production smoke on reroutenav.com after c6ff2c7 deployed (SMOKE_REQUIRE_ARI=1, from b-log-u32): **86 passed, 1 skipped, 0 failed** (1.4 min). The skip is navigator CRUD. Ari's take took 14.8 s.
- Tagged `demo-safe-2026-12-07b` on c6ff2c7; only the tag was pushed.
- Lance accepted the one Ari backup answer in the U32 follow-up preview smoke and the listed flags.

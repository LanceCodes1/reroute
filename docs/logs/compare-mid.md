# Compare mid widths: the three top boxes (a-compare-mid, Lance, Dec 13)

## The bug
At 1024–1280 px wide, sidebar open or closed, the Compare boxes for the demo trio were too narrow:
- In "Where it led", names ran into the "X of Y (N%)" lines and the people icons.
- In "Pay now", "$22–$28/hr (conditions apply)" was cut off at the card edge.

## Test first
New `e2e/compare-mid.spec.ts` (8 tests). It runs at 1024, 1180 and 1280, sidebar open and closed, in light and dark. It measures the real text with DOM ranges, because overflowing text doesn't widen its element's box. It checks that:
- no text or people row overlaps anything else in the box, within a row or across rows;
- nothing goes past the card's inner edge;
- the box doesn't scroll sideways;
- each name sits wholly above its numbers;
- the people sit left of the figure on the same line (compact rows).

At 390 and 1440 the same checks run, and Where it led keeps its old layout: each figure sits beside its name.

**Red first:** all 6 mid-width tests failed, and 390 and 1440 passed.
- At 1024 with the sidebar open, the pay text was cut off and the box scrolled sideways.
- At every mid width, names were not above their numbers.
- In my headless Chromium, the Where it led rows at 1180 and 1280 were tight but not yet colliding. Lance saw them collide, probably because his window is a little narrower (for example a visible scrollbar), which is why the test checks the layout itself.

## Fix (`src/components/CompareDash.tsx`, classes only)
From `md` up to 1440 px:
- each row stacks: the name (with its marker) on its own line;
- then the figure on the right, which may now shrink and wrap, so long pay text wraps;
- in Where it led, the people sit left of the figure on that same line, and the figure's line height is a little tighter;
- below `md` (390) and at 1440+ nothing changes.

## Approved test change (Lance, Dec 13: "Compact rows")
The first version, with the people under the figure, made the boxes 54 px taller. At 1280×800 only 164 px of chart showed on the first screen, and `compare-demo.spec.ts:128` and `demo-polish.spec.ts:81` require at least 200 px. Those bars were not changed.

Lance chose compact rows: the people sit beside the figure at mid widths. This changes one check in `e2e/r2-compare.spec.ts`:
- at 768–1439 px, the people sit left of the figure on the same line;
- elsewhere they stay under the figure, as before.

Result: **202.75 px** of chart at 1280×800.

## Screenshots (1180, before and after)
`docs/review/compare-mid/`: before and after, sidebar open and closed, light and dark.

## Checks
- tsc and lint clean; 2,493 unit tests pass (2 skipped); build clean.
- Local Compare specs on my `next start -p 3107`: 108/108.
- **Full local smoke** on my `next start -p 3107` (stopped by PID afterwards), under `~/Projects/.smoke-lock` (taken 14:51, deleted 15:00), `SMOKE_REQUIRE_ARI=1`, 2 workers: 569 passed, 1 failed, 6 skipped. The 1 was `chart-read.spec.ts:83` (keyboard, Enter opens the steps, an untouched area); alone it passed 5/5, 15 s apart, so it counts as a pass: **570/0/6**.

## Gray percentages (Lance, Dec 13, added to #102 before review; tests first)
- Wherever "X of Y (N%)" shows (`whereItLedLabel` is used only in the Compare boxes): "X of Y" stays dark and bold, and " (N%)" is normal weight in `text-muted-foreground`. Both sit inside the same `.num`, so every existing text check still matches "6 of 7 (86%)".
- New pure helper `whereItLedParts` in `src/lib/aboutPercent.ts`. `whereItLedLabel` now joins its two parts, so its output is unchanged. Unit tests 15 and 16 failed first, then passed.
- New `e2e/percent-muted.spec.ts` (4 tests: light and dark, at 390 and 1280). For each row it checks:
  - the percent is its own span, normal weight (400), in the muted color, and at least 4.5:1 on the card;
  - "X of Y" is still bold (700+) and at least 4.5:1.
  - Run against the old component first, all 4 failed; with the change, all 4 pass.
- No other changes. Checks: tsc and lint clean, 2,495 unit tests pass (2 skipped), build clean. Affected specs on my port 3107 (stopped by PID): 103/103.

## PR #102 preview smoke (Dec 13)
- **Run 1 (15:13) void: the internet dropped.** 366 passed, 208 failed (201 network errors), 6 skipped. My script then retested failures one by one and held `~/Projects/.smoke-lock` for about 3 hours; Lane C flagged it. I stopped my own task, confirmed none of my Playwright runs were left, and deleted the lock.
- **Rerun** at b0c6bbf (network 5/5; lock taken 18:39 after a 12 min wait for another lane, deleted 18:52; `SMOKE_REQUIRE_ARI=1`, 2 workers): **574 passed, 0 failed, 6 skipped**, 0 network errors, no retests. The lock is now deleted on exit or interrupt, and retests are capped (none if there are network errors or more than 10 failures).
- Lance checked the preview: "ship it".

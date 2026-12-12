# Hero subline and chart label (branch a-hero-line, from origin/main c511e8a; Dec 11)

## 2) Compare chart: "Stops" becomes "Where people stopped" (done; tests first)
- The label is one constant, `STOPS_LANE_LABEL` in `src/lib/pathChart/stopLabels.ts`, used by `PathChart`.
- **Red first:**
  - new unit test `pathChartStopsLabel.test.ts` (2): the exact words, printed once as one line, no "Stops"
  - new e2e `e2e/stops-label.spec.ts` (390 and 1280): inside the chart, one line, no overlap with other chart text. At first it failed: the label was 149 units wide and ran 51 units past the chart's left edge.
- **Fix:** the chart's left margin goes from 108 to 168 units, so the label fits with an 8-unit gap. The plot area narrows from 630 to 570 units. The chart already has a minimum width and scrolls sideways on phones, so the label stays on one line at 390.
- **No existing test pinned "Stops" or the margin, so none changed.**
- **Checks:** tsc and lint clean, 2,197 unit tests pass. Local production build (port 3107, stopped by PID), chart and compare specs (`stops-label`, `u49-compare-dash`, `chart-percent`, `compare-layout`, `r2-compare`, `u46-stack`, `u36-stack-detail`, `u47-turning-points`, `stack`, `compare-demo`, `demo-polish`, `u40-routes-stack`): 105 of 105.

## 1) Landing hero subline (waiting)
- The request said: `"<PASTE A OR B HERE>"`. The placeholder was never filled in, and options A and B aren't in the repo. Waiting for Lance's exact words; nothing was guessed.

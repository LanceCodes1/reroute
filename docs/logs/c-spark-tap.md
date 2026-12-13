# c-spark-tap (Dec 13): the spark is easier to see and tap

Branch from origin/main (b52ea9e, tag 12d). Reason: Lance found the spark too easy to miss and too hard to tap.

## 1. The spark
- Art stays 36 px. The button is now 44 px tall and 57 px wide, with the art at its right end and the button shifted 13 px past the edge: 44 px of it stays on screen as the tap area, and only about a quarter of the art (9 px) is tucked past the right edge (was a 36 px button, half hidden). Measured: art 36x36, tuck 9 px, tap box 44x44 on screen at 390 and 1280.
- Hover, focus and open still step it fully in. Reduce Motion unchanged (the slide exists only under no-preference; the blink and the hello too).
- The hello bubble and the sheet moved over a little so they clear the bigger button (right-9, sheet bottom 3.25rem).
- Tests updated, with the reason in the file: the peek test used "x < width - 16" (36 px, half hidden); it now asserts a 44 px on-screen tap width and height. The "small character" test used a 34-38 px button with its centre on the edge; it now asserts 36 px art, a 7-11 px tuck, a 44 px tap area, two eyes and a smile. New test: the spark never overlaps the Compare bar, the bottom nav or the page-guide button (Show me how), and steps fully in when focused.

## 2. "Two spark buttons"
- Could two render? Probed first: a test (kept as a guard) that watches the document from the first byte and counts sparks, hidden streaming containers and templates included, and a node probe over 36 loads (6 pages, 390 px). Never more than one spark at any moment, and one in the final page. So two cannot render from this code; it was timing.
- Fix (test only): `open()` in `ari-copilot.spec.ts` now waits for the real shell, like #98's `shellReady` (the layout's Suspense fallback is a copy of the frame; wait until the real shell replaced it), before measuring. The guard test stays. I could not reproduce the original failure locally, so this is "safe and consistent with the known cause", not proven to be that cause. If it ever shows up again it is logged, not retested into a pass.

## Checks (local build, port 3100, under ~/Projects/.smoke-lock)
tsc and lint clean; unit tests 2443 passed (2 live skipped); build clean. Full local smoke (SMOKE_REQUIRE_ARI=1, 2 workers): 573 tests, 570 passed, 0 failed, 3 skipped. No preview or prod smoke. Not merged. (The updated tests were written together with the code, not run red first.)

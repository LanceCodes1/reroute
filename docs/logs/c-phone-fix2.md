# c-phone-fix2 (Dec 14, 2026): four bugs from Lance's real iPhone test of #111 (Safari, keyboard open, /flyer-drop)

Note: #111 had already been merged and tagged 12-14e before this report; these fixes are a new PR on top of main.

1. Sheet under page chrome / see-through: the sheet is z-index 60 while open (header and More sheet 50, nav 40, Compare bar 30), with a plain
   opaque `background: var(--card)` fallback before `color-mix` (a browser without color-mix drew no background at all, so the Back link showed through).
2. Keyboard: bottom pinned to the keyboard's top = innerHeight - (vv.height + vv.offsetTop), via `watchKeyboard` (visualViewport resize and scroll).
   The sheet now rests at the screen bottom (nav hidden while it is open, focused or not): tapping a button inside it blurs the box, and the old
   nav toggle moved the sheet between finger down and up, so the tap landed on the dialog, not the button (found by the new spec).
3. The spark (and the hello) are hidden while the sheet is open; closing returns focus to the spark. Found: the Reduce Motion safety net makes
   `transition-property: all` last 0.01 ms, so the spark's visibility change was a hair late and `focus()` failed; the spark now transitions only transform and filter.
4. Text box: one 2 px ring touching its border (border takes the ring color), no 3 px ring 2 px off the border; spec pins width, offset, color, and >= 3:1.

Tests first: 3 CSS units red + the new spec red on the old build (9 failed). Existing tests changed (Lance, Dec 14): the sheet now sits where the spark was
(`ari-copilot-sheet.spec.ts`: bottom edges line up instead of "above the spark"); `phone-fit.spec.ts`: nav stays out while the sheet is open, back after closing.
Local: units, tsc, lint, build clean; ari-copilot, sheet, fixes, mic, layers, phone-fit specs 101 passed. Screenshots: docs/review/phone-fix2/{before,after}.
A real keyboard is only simulated (a fake visualViewport); Lance retests on the iPhone.
Preview smoke (65bfee1): 658 passed, 0 failed, 11 skipped (one new: the phones-only keyboard test at 1280), 0 network errors.

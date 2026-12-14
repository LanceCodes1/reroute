# c-phone-fix (Dec 14, 2026): phone fix pass from Lance's real iPhone test

Audit (prod, WebKit iPhone emulation, 390 and 375): no sideways overflow on any page. Culprit: the Copilot textarea inherited 14 px, so iOS
zoomed the page on focus, pushing the sheet's right edge and Send off-screen and moving the fixed bottom nav.

Changes (tests first: `phoneCss.test.ts` 3 red, `e2e/phone-fit.spec.ts` signed-in red on font size 14):
- Fields 16 px below md (globals.css, unlayered); spec pins the computed size on every page and the textarea.
- Sheet capped at `max(40dvh, 15rem)` and above the keyboard on phones; only the reply scrolls.
- Phone bottom nav (and Compare bar) hide while a field has focus (`body:has(:focus)`), return on blur; spark/sheet drop to the nav's place.
- Keyboard follow: `keyboardInset` from `visualViewport` lifts the sheet over the keyboard (unit-tested; not verified on a real keyboard).
- Textarea: 14 px corners, smooth height growth (none under Reduce Motion).

Decision for Lance: "lighter border" was tried (60% alpha) and failed the existing 3:1 control-edge check in `ari-copilot-sheet.spec.ts`
(2.31). Test not weakened; the border stays full `--input`. Softer corners and a roomier box carry the lighter look.

Local: units, tsc, lint, build clean; phone-fit + sheet + ari-copilot + fixes + mic specs 92 passed. Screenshots: `docs/review/phone-fix/{before,after}/`.
Preview smoke (4af9dd0): 649 passed, 0 failed, 10 skipped, 0 network errors.

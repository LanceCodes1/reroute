# Select style: teal selected look, teal focus ring, one hover lift (Lane B, Dec 14, 2026)

Branch `b-select-style` from origin/main. No PR.

**Prompt (Lance):** every clickable card and chip gets the Sample routes tabs' hover lift (Compare "Ask another AI" chips, Ask Ari answer chips, Send a flyer sample tray cards, Browse program cards), respecting Reduce Motion. Selected keeps the ✓ but the near-black ring becomes a teal-green 2 px ring plus a light teal fill, AA in light and dark, one shared style. The focus ring is the same teal, at least 3:1 in both themes. Don't touch the AriCopilot files.

## What changed
- `src/lib/selectedLook.ts`:
  - `SELECTED_RING` = `ring-2 ring-selected selected-fill`.
  - `SELECTED_RING_WHEN_CHECKED` = the same look under `has-[:checked]`.
  - New `HOVER_LIFT` = `lift keep-ring hover:bg-muted`. This is the routes tabs' lift. `keep-ring` keeps a selected ring visible under the hover shadow.
- `src/app/globals.css`:
  - New tokens `--selected` (`#00796F` light, `#2EC4A0` dark) and `--selected-fill` (`#E6F2F0` light, `#163330` dark).
  - A `selected-fill` utility, drawn as a background image so it shows over `bg-card`.
  - `--focus` is now the same teal in both themes.
- **Components:**
  - `AskOutside` and `AskAriPanel` chips: `HOVER_LIFT`. Ari's checked border is teal (it was `border-foreground`).
  - `SampleFlyerTray`: `HOVER_LIFT` replaces `transition-colors hover:bg-alt/10`.
  - `SelectableCard` (Browse): keeps its `lift-within` rise and softer glow, and gains the `hover:bg-muted` tint.
  - Card, Routes tabs and the Routes "Showing" card pick up the new look through `SELECTED_RING`, with no file change.
- **Not touched:** the AriCopilot files. The ✓ badges and icons are unchanged.
- **Docs:** DESIGN-SYSTEM.md (token table, Sections 3, 4 and 5) and the PROGRESS.md decision log.

## Why the fill is solid, not see-through
A translucent teal over the dark card lifts its brightness, and muted text drops to about 3.8:1, under AA. A solid tint per theme, picked close to the card's brightness, keeps it AA:

| | Light (`#E6F2F0`) | Dark (`#163330`) |
| --- | --- | --- |
| Ring on fill | 4.62 | 6.14 |
| Muted text on fill | 4.76 | 4.70 |
| Body text on fill | 15.61 | 12.41 |

## Focus ring contrast (3:1 needed)
| | Page | Card | Muted | Midnight top bar | Amber button |
| --- | --- | --- | --- | --- | --- |
| Light `#00796F` | 4.85 | 5.30 | 4.52 | 3.38 | 3.23 |
| Dark `#2EC4A0` | 8.11 | 6.37 | 7.32 | (page) | n/a: 2 px gap shows the page |

## Tests (first)
- New `src/lib/__tests__/selectStyle.test.ts` (23 tests). It ran red first: 17 failed, and the 6 that passed already were the check-mark and Reduce Motion guards.
  - Before any code, I changed my own new test from a translucent fill to a solid fill, for the AA reason above.
- **Existing tests changed** (both pinned the old near-black ring), each with the comment "Lance approved: selected look is teal":
  - `src/lib/__tests__/card.test.ts`: `ring-focus` → `ring-selected` + `selected-fill`.
  - `src/lib/__tests__/hallmarkFixes.test.ts`: the `SELECTED_RING` / `SELECTED_RING_WHEN_CHECKED` values.
- No other existing unit test broke.
- **Checks:** units 2,531 passed and 2 skipped (186 files). tsc and lint are clean, and the build is clean.

## Screenshots
`docs/design/select-style/`:
- **Before** (`before-*`): production, which is main.
- **After** (`after-*`): the local build of this branch.
- **Views:** Browse with two picks and a picked card hovered, Compare "Ask another AI" with a chip picked and the next hovered, Ask Ari chips (picked + hovered, then keyboard focus), and Routes tabs (hovered, then keyboard focus).
- **Sizes:** 390 and 1280, light and dark.
- The flyer tray isn't shot: it needs sign-in.

## Review (fresh reviewer, no HIGH)
- **MEDIUM, fixed:** the border inside the ring stayed gray in 3 of 4 places, a two-tone outline. `SELECTED_RING` and `SELECTED_RING_WHEN_CHECKED` now carry `border-selected!` (important, so it beats each place's own border color).
- **MEDIUM, fixed:** the tests read only source text. New `e2e/select-style.spec.ts` (7 tests) checks what renders, in light and dark:
  - the teal ring, border and fill
  - the teal keyboard focus color
  - the hover rise and tint
  - Reduce Motion: no movement, shadow only
- **LOW, fixed:** Routes tabs and cards now use `HOVER_LIFT`, so they stay tied to the shared style.
- **LOW, fixed:** the DESIGN-SYSTEM "midnight bar" focus figure was misleading, because those bars carry the dark tokens.
- **LOW, open for Lance:**
  - Plain checkboxes and radios in Build my stack, Compare toggles and the share-report form don't use the shared look.
  - Sample flyer cards still lift while busy.
  - The dark fill `#163330` is very subtle (1.04:1 against the card); a brighter fill would push muted text under AA.
  - Focus and selected now share one teal (as before, when both were the focus color).

## Local e2e (lock `~/Projects/.smoke-lock`, port 3005, Dec 14)
- **570 passed, 28 skipped, 4 failed.** The new select-style spec passed 7 of 7.
- **All 4 failures are one existing test:** `e2e/r3-polish.spec.ts:93` (light and dark, 390 and 1280), "Ask another AI … the 3:1 control edge".
  - It expects the picked chip's border to be the gray edge color (`rgb(95, 107, 118)` / `rgb(141, 154, 164)`). It now gets teal (`rgb(0, 121, 111)` / `rgb(46, 196, 160)`), from the review fix above.
  - This isn't the near-black ring Lance cleared, so it's **STOPPED for Lance's call:** either OK the test change ("picked choice: teal border"), or keep the gray border on picked chips (drop `border-selected!` from the shared look).
- The lock and the port-3005 server were released by the script's exit trap.

## Lance's call (Dec 14)
- **Approved:** `e2e/r3-polish.spec.ts:93` now expects the teal border on the picked Ask another AI chip. Unpicked chips keep the gray edge. Logged reason in the test: "Lance approved: selected look is teal".
- The checkboxes and the busy flyer cards stay as they are until after Demo Day.
- Rerun under the lock (port 3005): r3-polish + select-style, 19 of 19 passed.
- The PR is opened with no preview smoke. It ships after the Ari sheet fix and voice, with main merged in then.

## Dec 14 (later): main merged in after voice (#103) and the sheet fix (#110)
- Merged origin/main (62 commits) as `009bcc4`. One conflict, at the end of `globals.css`: both sides had appended a block. I kept the select-style block, then main's phone fix (16 px fields, nav steps aside while typing) and its Clerk badge rule.
- Checks: tsc and lint are clean. Unit tests: 196 files, 2,630 passed, 2 skipped. The build is clean.
- Local run on port 3005 under the lock (after Lane A, with a trap): select-style and r3-polish gave 19 passed.
- **Preview smoke, run once** on `5208f12` under the lock (network 5 of 5 = 200, SMOKE_REQUIRE_ARI=1, 2 workers) against https://reroute-git-b-select-style-lance-codes-1.vercel.app: **639 passed, 30 skipped, 1 failed.**
  - The one failure: `flyer-participants.spec.ts:228` (light at 390) hit the 120 s timeout waiting for the file chooser. That makes it a slow failure, so the retest rule applies.
  - Retest under the lock, alone, 5 times, 15 s apart: **5 of 5 passed** (4.6 to 6.2 s each). Counted as a flake. Net result: 640 passed, 0 real failures.
- PR #108 is ready. Stopped for Lance's "ship it". Before merging, check that no other lane's prod smoke is running.

## Dec 14 (night): ship (Lance: "ship it" once #119 is merged and tagged)
- I waited (checking every 2 min) until #119 merged as `d17fcd5` and `demo-safe-2026-12-14i` pointed at it.
- Merged origin/main in cleanly as `fba28da`.
- Checks: tsc and lint are clean. Unit tests: 197 files, 2,649 passed, 2 skipped. The build is clean.
- Local run on port 3005 under the lock (with a trap): select-style, r3-polish and ari-copilot gave 77 passed.
- **Preview smoke, run once** on `d86fb1b` under the lock (network 5 of 5, SMOKE_REQUIRE_ARI=1, 2 workers): **656 passed, 31 skipped, 0 failed**, with no retests.

# Release 4 (Dec 9, 2026, branch c-release-4)

## Build
Base origin/main 05425e1 (= demo-safe-2026-12-09a). Merged origin/brand-kit (PR #82, clean), then origin/a-r3-polish (PR #83). One conflict, src/app/globals.css (both lanes appended a labeled block at the end). Kept both blocks: BRAND KIT v1 lockup hover/focus, then Round 3 polish colors. Checked: braces 74/74 (main 67 + brand 4 + r3 3); every line added by either branch is present once (insertions 19 + 28 = 47, deletions 3 = a-r3-polish's); no conflict markers. No other conflicts.

## Local checks (merge commit eea6340)
tsc clean, lint clean, vitest 140 files / 1956 tests, build OK, full Playwright (production build, 2 workers): 399 passed, 1 skipped (navigator-crud, needs E2E_NAVIGATOR=1), 0 failed.
First full run was invalid: a stale server held port 3100, so 379 tests got connection refused. Not a code failure; rerun on a fresh port is the result above.

## Preview smoke (PR #85, SHA cc86bc8, SMOKE_REQUIRE_ARI=1, 2 workers)
399 passed, 1 skipped (navigator-crud, needs E2E_NAVIGATOR=1), 0 failed (7.7 min). No retests needed.
Preview: https://reroute-git-c-release-4-lance-codes-1.vercel.app

## After "ship it" (not done yet)
Production smoke on reroutenav.com, then tag demo-safe-2026-12-09b.

## Two fixes after Lance's preview review (Dec 9)

### 1. Ask another AI buttons
"Open in Claude ↗" / "Open in ChatGPT ↗" were solid teal-green; now the same look as "Get my quick summary": teal-green outline and text, deeper `alt/10` tint on hover and keyboard focus, 44+ px (action-lg: 56 phone / 52 desktop), same in light and dark. One shared class, `ALT_OUTLINE_CLASS` in `src/components/ui/button.tsx`, now used by both, so they cannot drift (unit test checks both files use it). "Ask Ari about these" is still the only amber button (the R3 test still asserts it).
- Quick-summary button gained the same keyboard-focus tint (it only had hover before), so the two match exactly.
- Note: the quick-summary button's resting fill is the card color, not a tint, so "match exactly" means the Open buttons rest on the card color too; the tint appears on hover and focus. Say if you want a resting tint on both.
- Test changed (Lance OK): `e2e/r3-polish.spec.ts` "Ask another AI ..." pinned the SOLID style (`background-color` = #2EC4A0 with midnight text). Reason: the solid style was too loud and Lance asked for the quick-summary look. It now asserts teal-green text and border, 1px border, 16px radius, no solid fill, no amber, and a different background on hover and on keyboard focus. Everything else in that test (44 px, choices, no logos, AA, one amber button) is unchanged. The unused MIDNIGHT constant was removed.

### 2. Logo spacing by ink
Measured on a 2x screenshot at 23 px (`e2e/helpers/inkGaps.ts`): the plain left-to-right ink gaps were already R-e 3 px vs e-r 2 px, but the closest same-row clearance was R-e 6 px vs e-r 2 px, because the R's bowl sits high and its leg sweeps away. That is why it read apart. Fix: `mr-[-0.087em]` on the mark (`Lockup.tsx`). Now both gaps and the closest clearance match within 1 px at the landing bar, app header and phone header; R and e share a baseline (±2 px); header 56 px; link still "Reroute home". Only the mark moves, nothing else.
- Test changed (my own, from the earlier logo tweak): the "mark hugs the word" box-gap check required a non-negative gap; it now allows the mark's box to tuck up to 0.1em under the word, since spacing is by ink.
- Screenshots (2x): docs/design/references/brand-kit/before-r4-{landing-1280,app-1280,phone-390}.png and after-r4-{landing-1280,app-1280,phone-390}.png; buttons: after-r4-ask-another-ai-{light,dark}.png.

### Checks
tsc, lint, 1958 unit tests, build clean. 121 affected specs pass on a production build (2 workers). On the dev server the keyboard-motion specs failed only because of Next's dev overlay (`NEXTJS-PORTAL`), so verification used the production build.

## Merge of origin/a-r3-polish again (Dec 9, Lane A 7432db2: 2 px edge on the picked Ask another AI choice)
Merged into c-release-4 with no conflicts. Both edits to `AskOutside.tsx` landed: Lane A's `has-[:checked]:border-2` on the choice labels and my `ALT_OUTLINE_CLASS` on the Open links (different lines, nothing overridden). `e2e/r3-polish.spec.ts` kept both: Lane A's 2 px / EDGE assertions and my outline-style assertions.
- Local (production build, 2 workers): tsc clean, `eslint src e2e` clean, 1958 unit tests, build OK, 121 affected specs passed. (Plain `npm run lint` also scans the gitignored `test-results/` Playwright traces and flags 2 errors in them; not source.)
- Preview smoke (SHA 4bf3244, SMOKE_REQUIRE_ARI=1, 2 workers): 402 passed, 1 skipped (navigator-crud, needs E2E_NAVIGATOR=1), 0 failed. No retests needed.
- An earlier smoke on c055048 had 2 failures (ari-deadline "signed in: a hung Ask Ari", compare-demo "longest names at 1280×800"); it overlapped my push and redeploy of the preview, so it is not counted. Those two passed in the 402 above.

## Shipped (Dec 9, Lance: "ship it")
PR #85 merged with a merge commit: b3b6414. Production deployed (Vercel success). reroutenav.com serves the new lockup (`data-lockup="dark"`, `brand-lockup-link`) and `/icon.png` (200).
Production smoke (https://reroutenav.com, SMOKE_REQUIRE_ARI=1, 2 workers): 402 passed, 1 skipped (navigator-crud, needs E2E_NAVIGATOR=1), 0 failed (6.4 min). No retests needed.
Tagged b3b6414 `demo-safe-2026-12-09b` and pushed only the tag.

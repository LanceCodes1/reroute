# b-hallmark-fixes: top items from the hallmark audit (Fri Dec 11, 2026)

Source: `docs/design/hallmark-audit.md` (brought from b-hallmark-audit). Lance: "Tests first. Design system is the boss."

## What changed
1. **One selection style** (`src/lib/selectedLook.ts`): the program card's 2 px ring in the focus color (Midnight light,
   Amber dark) plus a check. Ask Ari's chips, the Routes tab and the Routes "Showing" card use it; no amber fill.
   The nav's amber cushion stays: the design system names it the active page, not a selection.
2. **One page heading** (`src/lib/pageHeading.ts`): Manrope 700, 28 px phone, 36 px desktop. Browse, program, Compare,
   Ask Ari, Build my stack, Sample routes, Send a flyer, About, What's next and Admin. Creator's h1 is Lane A's (PR #91)
   and already measures 28 / 36; not touched. Ask Ari keeps its centered heading (alignment wasn't in this list).
3. **44 px tap targets:** a `.tap-44` invisible layer (no layout change) on the Browse names, Compare chip names,
   "← All programs" (program page) and "← Back to About". The "X of Y" figures get a real 44 px height (rows are 2 px
   apart, so an invisible layer would overlap the next row).
4. **Ari's violet look:** `--ari-violet` #6D4AE0 light / #A99BFF dark (text AA: 5.67 and 5.90 on the card) and
   `--ari-glow`. The /ari card's edge, glow and explainer line, and the landing's Meet Ari card edge, glow and "AI guide".
5. **Landing pay tag:** outlined (2 px edge), not an amber fill; still text-xl bold.
6. **Program page:** no all-caps labels; "Add to compare" is the default (amber) button, the page's only amber.
Kept: "Snap a photo" on What's next (Lance: Flyer Drop takes photos now). Not touched: Ari orb files, Browse flyer
line, creator title. `AskAriPanel.tsx` is also edited by Lane C's PR #90, on other lines (no overlap).

## Tests
- First, watched red: `src/lib/__tests__/hallmarkFixes.test.ts` (21, modules missing) and `e2e/hallmark-fixes.spec.ts`
  (22, all red against production = this branch's base, each for the right reason).
- Existing tests changed (they pinned item 4's old look, allowed by Lance's brief):
  - `src/lib/__tests__/r2Ari.test.ts`: the explainer note `text-primary` → `text-ari-violet`; the card glow teal
    `rgb(31_181_167…)` → `var(--ari-glow)`. Reason: item 4, Ari's card uses the violet Ari look.
  - `e2e/r2-ari.spec.ts`: the explainer color = the h1 color → Ari's violet; the glow `31, 181, 167` → Ari's violet.
    Same reason.
- STOPPED: two other existing tests fail and are not pins of the old look:
  `e2e/compare-demo.spec.ts:128` and `e2e/demo-polish.spec.ts:81` ("at least 200 px of chart on the first screen at
  1280×800"): 184.75 px now. Cause: the 36 px heading (+8 px) and three 44 px "X of Y" rows (+21 px). Asked Lance.

## Lance's answer (Dec 11): tighten spacing
Code only, no test change: the Where it led rows have no gap (the figures are 44 px themselves), the shared heading's
desktop line height is 42 px (1.17, inside the 1.15–1.25 rule), Compare's gap between the picks and Path Builder is
16 px (was 20), Path Builder's inner gaps are 8 px (were 12). `compare-demo:128` and `demo-polish:81` pass unchanged.

## Local checks (port 3005, production build)
- Units 2177/2177, tsc and lint clean, build OK. New: hallmarkFixes 21, hallmark-fixes e2e 22.
- Full local e2e: 468 passed, 20 skipped, 4 failed: `u49-compare-dash:20` at 390 and 1280 (the page never loaded, 0
  boxes after 5 s), `u46-stack:91` and `u48-ari-clear:70` (60 s page-load timeouts). Each alone 5 times: 5/5. Compare's
  first-screen specs: 28 passed.
- Before / after screenshots: `docs/design/hallmark-fixes/{before,after}-<view>-<width>-<theme>.jpg` (8 views × 390 /
  1280 × light / dark). Before = production at `92e5cdc` (this branch's base); after = the local build.

## Fresh review (Dec 11): no HIGH; four MEDIUMs fixed, tests first
- M1, the Routes "Showing" card lost its ring on hover (`.lift:hover`'s shadow replaced it): a new
  `.lift.keep-ring:hover` rule keeps the ring under the lift shadow. I first edited `.lift:hover` itself, but that
  broke `liftAndSnap.test.ts` (it pins that rule), and dropping `lift` from the selected card broke `u40RoutesView`
  (every card lifts). Neither test was changed; the fix moved to a separate rule.
- M2, after "Add to compare" the page had a second amber button: "Remove from compare" (and "full") are now outline
  buttons. "Send report" is outline too (the page's one amber stays "Add to compare"); Send report and Cancel are 44 px+.
- M3, missed headings: Admin's Add program / Edit program and the preview pages' `PREVIEW_H1` use the shared heading.
- M4, Compare's "Ask another AI" chips had their own selected look (2 px border, grey fill, native radio): they now
  use the ring + a check, with the radio hidden for screen readers only. The check is a text ✓, not an icon:
  `askOutsideView.test.ts` says that box has no images or icons (no logos). That test is unchanged.
- LOWs left for Lance: the Routes tab width shifts about 22 px when the check appears; the landing pay chip is now
  less loud than the program name (a judgement call); the /ari explainer line is violet too, a step beyond "edge
  and glow".
- New checks: 4 units (21 → 25) and e2e (22 → 24, plus a hover-ring check and the program page's amber count after a
  pick; the color checks wait out the buttons' 150 ms fade).
- M4 follow-up: the full local e2e then failed `e2e/u44-ari-simple.spec.ts:61` (Playwright can't `.check()` an
  `sr-only` radio) and `e2e/r3-polish.spec.ts:105` ×4 (it pinned the picked choice's 2 px edge, Lance's Dec 9 call, PR
  #83). u44: code fix, the radio is now an invisible full-chip layer (still a real radio); test unchanged.
  r3-polish: asked Lance; he chose "Update the test". Changed line 105: every choice keeps a 1 px edge and the picked
  one has the shared 2 px ring (box-shadow `0 0 0 2px`). Reason: item 1, one selection style everywhere.

## After the review fixes
- Units 2181/2181, tsc and lint clean, build OK. Full local e2e (port 3005): 474 passed, 20 skipped, 0 failed.
- After screenshots retaken on the final build.
- PR #92. Preview smoke once (`SMOKE_REQUIRE_ARI=1`, 2 workers) on
  https://reroute-git-b-hallmark-fixes-lance-codes-1.vercel.app at `b5426f9`: 474 passed, 20 skipped, 0 failed; no
  retests needed. STOPPED before merge.

## Follow-ups (Lance, Dec 11), tests first
1. Routes tabs reserve the check's space (the check is always there, invisible when not picked), so a tab's width
   never changes when picked. New unit + e2e (tab widths equal before and after picking another tab); watched red.
2. Landing pay chip: still outlined, no amber fill, but the pay text is the strongest figure on the card again: 28 px
   phone / 32 px desktop, bold, larger than the program name (24 px). New e2e (pay size > name size, weight ≥ name's).
- My own PR tests changed to match (both written in this PR): "unselected tabs have no check" → "check hidden", and the
  unit's "text-xl" → "28 px or more". The ring checks now retry (the ring fades in after a tab switch).
- Kept: the violet line under Ari's card (Lance).
- Units 2182/2182, tsc, lint, build; hallmark e2e 24/24; full local e2e 474 passed, 20 skipped, 0 failed. After shots retaken.
- Preview smoke once at `3d0f790` (`SMOKE_REQUIRE_ARI=1`, 2 workers): 473 passed, 20 skipped, 1 failed:
  `release2-contrast.spec.ts:122` (light, Ari signed-in box), Clerk sign-in "Too Many Requests" (rate limit, not
  this change). Retest rule alone ×5, 15 s apart: 4/5; run 5 hit the same Clerk 429 (back-to-back sign-ins). After a
  2-minute cooldown, a second ×5 set: 5/5. Flagged for Lance, since the first set wasn't a clean 5/5. STOPPED before merge;
  ships after PR #91.

## Shipped (Dec 11)
- Lance checked the #92 preview and said ship it, #92 first (after #91, merged earlier). main merged into
  b-hallmark-fixes (`799e539`), then units 2195/2195, tsc, lint, build, and full local e2e: 482 passed, 23 skipped,
  1 failed. The failure was `ari-signed-in.spec.ts:14`, "smoke user over today's limit" (the local Ari daily quota,
  not code). PR #92 merged with a merge commit: `c511e8a`.
- Prod deploy confirmed (reroutenav.com serves the new landing pay chip). Before the smoke, Lane C's own short
  Playwright run (reroute-c) was waited out, not stopped.
- Full prod smoke from a clean origin/main checkout (b-log-92, `SMOKE_REQUIRE_ARI=1`, 2 workers): 483 passed,
  23 skipped, 0 failed; no retests needed. Tag `demo-safe-2026-12-11b` → `c511e8a`.

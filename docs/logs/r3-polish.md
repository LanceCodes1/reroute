# Round 3 polish: color roles (Wed Dec 9)

**Task (Lance):** branch `a-r3-polish` from `origin/main` (05425e1, Release 3 in it). Color roles: **amber = main action, teal-green = the other option, violet = Ari's look only.**
- No number, word or database changes.
- The header and logo (Lane C) and the navigator pages (Lane B) are untouched.
- The page title glow is unchanged.
- All new CSS is in one labeled block at the end of `globals.css`.

## 1. Chart: the third path is teal-green
- **Light `#00796F`** reuses the existing Route Teal (`--teal-text` / `--secondary`).
- **Dark `#2EC4A0`** is a brighter bluish green, close to Okabe-Ito `#009E73` in hue.
- Marker shapes are unchanged (circle, square, diamond).
- The line, band, effort-pill tint, box markers, label swatch and leader line all read `--path-3` through `pathColor`. No chart code changed.
- **Contrast (needs 3:1):**
  - light: 5.30:1 on the card, 4.85:1 on the page
  - dark: 6.37:1 on the card, 8.11:1 on the page
- **Color-blind check.**
  - **Method:** I simulated protanopia and deuteranopia with the Machado, Oliveira & Fernandes (2009) matrices at full strength, applied in linear sRGB. Then I measured the CIEDE2000 distance (ΔE00) between the simulated colors. The script ran from the scratchpad. The same math is now a unit test (`r3Polish.test.ts`), which fails below 15. The old pink failed it under protanopia.

  | ΔE00 (normal / protan / deutan) | vs blue | vs orange |
  |---|---|---|
  | Old pink, light `#A23B72` | 41.7 / **14.2** / 18.8 | 38.5 / 40.2 / 30.9 |
  | New green, light `#00796F` | 26.0 / 22.8 / **18.1** | 45.1 / 22.9 / 31.9 |
  | Old pink, dark `#CC79A7` | 45.5 / **14.0** / 15.7 | 49.0 / 43.4 / 36.3 |
  | New green, dark `#2EC4A0` | 30.3 / 31.1 / 24.9 | 42.7 / **20.5** / 25.8 |

  - The closest pair improves from 14.0 to 18.1. Blue vs orange is about 48 to 54 for reference.
  - In dark mode I also tried the existing teal tokens. `#1FB5A7` scored 15.5 against blue under deuteranopia and `#00A496` scored 17.5. Both were too close to the sky-blue line, so dark mode uses a new value.
  - Shapes stay the second cue, so color is never the only cue.

## 2. Ask Ari, signed out
- "Get my quick summary" keeps the outline button but now has a teal-green edge and text, `--alt-text`. On hover it takes a light green tint (`bg-alt/10`).
- Contrast, measured on the page:
  - light: 5.30 at rest, 4.89 on hover
  - dark: 6.37 at rest, 5.32 on hover
- "Sign in to ask Ari" stays amber.
- **Flag (not changed):** the picked answers in the quick questions ("✓ Not sure") are still amber chips. Under the new roles you may want them teal-green. Not in this task's list.

## 3. Ask another AI (Compare)
- **The 3 choices:**
  - now 14 px text, 44 px tall, with a hairline edge and supporting-text color
  - the picked one gets the control edge, a muted fill, bold dark text, and the radio dot
  - the first is still picked
  - The old look was 16 px text, 48 px tall, with a heavy 2 px outline.
- **Open in Claude ↗ / Open in ChatGPT ↗:**
  - solid `--alt` (`#2EC4A0`, the same fill in both modes, like amber) with a Midnight label: 8.11:1 at rest, 6.65 on hover in light, 8.74 in dark
  - button shadow, no logos
- "Ask Ari about these" is still the only amber button on Compare. The e2e test checks every visible link and button.

## New tokens (one block at the end of `globals.css`)
- `--path-3`
- `--alt`, the solid "other option" fill
- `--alt-foreground`, always Midnight
- `--alt-text`, text and outline
- Registered with Tailwind in a second `@theme inline` there.
- The old `:root` / `.dark` Path Builder block keeps `--path-1` and `--path-2`, with a pointer to the new block.

## Test changes (Lance approved: tests that pin the old --path-3; same strength)
- `designTokens.test.ts`: "keeps the Path Builder line colors exactly as they were" became "exactly as set", with the new exact `--path-3` values in both modes.
- `theme.spec.ts`: the dark-mode exact values now expect `#2EC4A0` for the third path.
- Each change has a dated reason in the file.
- No test pinned the quick-summary button's look or the Ask another AI looks, so nothing else changed.

## Checks
- **Red first:**
  - unit: 8 failed (new `r3Polish.test.ts` plus the changed pin)
  - new e2e `r3-polish.spec.ts` against production: 12 of 12 failed, each for the right reason (pink token, dark text on the quick button, 16 px choices)
- **Green:**
  - `tsc` and lint clean, 1,951 unit tests pass, build clean
  - local production build (port 3100): the new spec passes 12 of 12 (light and dark × 390 and 1280)
  - full e2e except the live Ari ask, 2 workers, no retries: **375 passed, 0 failed, 1 skipped** (navigator CRUD, gated on `E2E_NAVIGATOR`)
- **Screenshots:** `docs/design/references/r3/` holds the chart, Ask another AI and Ari for light and dark at 390 and 1280.

## Review (fresh reviewer, read-only)
- **High:** none.
- **Fixed (medium):**
  1. The chart test only proved "some green somewhere" in `main`. In light mode the path green equals the teal used elsewhere. It now checks the rendered color of the third path's line, band, effort tint and markers one by one.
  2. The unpicked question choices had only the decorative hairline (1.4:1). Every choice now uses the 3:1 control edge `--edge`. They stay quiet: 14 px plain text, 1 px edge.
- **Fixed (low):**
  - `DESIGN-SYSTEM.md` no longer says the path colors "stay exactly as they are".
  - The "no red/green" comments in `globals.css` and `CompareDash.tsx` now say what they mean: no red-and-green pair, and no green-for-good.
- **Flags for Lance (not changed):**
  - The picked choice is shown by the radio dot, bold dark text and a muted fill, with a 1 px edge. DESIGN-SYSTEM section 4 asks for a 2 px outline on a selected card. I kept 1 px because you asked for quieter. Say if you want the 2 px back on the picked one.
  - In light mode, path 3 is exactly Route Teal, the color the doc gives to outcome indicators. In "Where it led", path 3's "got a job" people are now filled green, which can read as "good". Shapes and words are unchanged.
  - The "Getting your summary…" pending label is at 50% opacity, so it's below AA. This was already true before Round 3; WCAG exempts disabled controls.
- **Checks after the fixes:** tsc and lint clean, 1,951 unit tests pass, build clean. The new spec plus the Compare, Ask another AI, Ari and theme specs (7 files), 2 workers: 63 passed, 0 failed.

## Preview smoke
- Branch preview at af4e352, full suite, `SMOKE_REQUIRE_ARI=1`, 2 workers: **376 passed, 0 failed, 1 skipped** (navigator CRUD, gated on `E2E_NAVIGATOR`, never set). 7.1 min. No retests.
- Includes the live signed-in Ari ask, which used one of the test user's daily answers.

## Lance's calls on PR #83 (Dec 9)
1. **The picked Ask another AI choice goes back to the design system's 2 px edge** (`--edge`, 3:1). Unpicked choices keep the quiet 1 px edge.
   - Test changed: only this round's own `e2e/r3-polish.spec.ts`. It pinned 1 px on all three choices. Reason: Lance's call on PR #83.
   - It now expects 2 px on the picked choice, 1 px on the others, and the `--edge` color on all three. It failed first (4 of 4), then passed.
2. **The amber "✓" chips on Ask Ari stay** as they are.
3. **Program 3's people stay filled in its own green**, like the other programs' colors.
- **Checks:**
  - tsc and lint clean, 1,951 unit tests pass, build clean
  - affected specs (r3-polish, ask-outside, u44, r2-compare, u49, theme, u48, smoke), local build, 2 workers, no retries: 66 passed, 0 failed
  - No preview smoke, per Lance: Release 4 will run it.

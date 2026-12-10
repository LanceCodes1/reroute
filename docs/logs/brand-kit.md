# Brand kit v1 (Dec 9, 2026, branch brand-kit)

## What changed
- Icons by file convention only (no `metadata.icons`): `src/app/favicon.ico`, `apple-icon.png` (180), `icon.png` (512) from `public/brand/`. Old `icon.svg` removed so there is one icon link per kind. Manifest icons: 512 and 180; colors unchanged (#101820).
- `Lockup` (`src/components/Lockup.tsx`, paths in `BrandMarkPaths.tsx` generated from the kit SVG): mark at 0.7em (Poppins cap height) + "e" + "route". Poppins 700 via next/font/google for the wordmark only (Lance's one font exception; noted in DESIGN-SYSTEM.md).
- `HomeLogo` now renders the on-dark lockup. Every logo spot (landing top bar, app header, phone header) sits on midnight in both themes, so all use on-dark. Name stays "Reroute home"; the lockup is aria-hidden. Phone house icon kept (landing-story spec requires it).
- Hover and keyboard focus: amber drop-shadow glow and 1 px lift in one labeled block at the end of `globals.css`; Reduce Motion keeps the glow, drops the lift. The solid 3 px focus ring is untouched.
- README moved to `docs/design/brand/README.md`.

## Test change (needs Lance's eye)
`src/lib/__tests__/appIcons.test.ts` asserted the Dec 7 road-R amber tile (`icon.svg`) and a 16/32/48 favicon. The kit's favicon has 16 and 32 only and `icon.svg` is gone, so those assertions were replaced with checks that the site files equal the kit files, sizes are 512/180/16+32, there is no icon.svg, and no `metadata.icons`. Reason: the icons themselves were replaced by Lance's decision. I took approval of the plan, which flagged this, as the OK. No other existing test was changed.

## Timing
Steps 0, 1 and the Lockup were done before the tag. `demo-safe-2026-12-09a` appeared on origin; origin/main merged before touching HomeLogo.

## Checks
tsc clean, lint clean, vitest 139 files / 1945 tests, build OK. Playwright (2 workers, own dev server): brand-kit-lockup, brand-kit-icons, u43-frame, u51-polish, landing-story, theme, smoke, bottom-nav, release2-contrast: 90 passed. Header height 56 px at 1280 unchanged; the link box does not move on hover.

## Lance's decisions (Dec 9)
- Keep the `appIcons.test.ts` change (Lance OK; the old test pinned the replaced icon).

## Preview smoke (PR #82 preview, SMOKE_REQUIRE_ARI=1, 2 workers)
381 passed, 1 skipped, 0 failed (7.1 min). No retests needed. Preview: https://reroute-git-brand-kit-lance-codes-1.vercel.app

## Logo tweaks (Dec 9)
- Lockup 20px -> 23px (+15%) everywhere it shows (one component). Gap between R and "eroute" 0.14em -> 0.05em, so it reads as one word. Mark stays 0.7em (cap height).
- Header unchanged at 56px (app, md+); landing bar >= 64px; no overlap with the Sample data label, theme switch or Sign in at 390, 1024, 1280; no sideways scroll. Tests written first (5 red), then green.
- Header uses reroute-mark-on-dark.svg's road R: test asserts 2 cream paths + 28 amber dash paths. Browser favicon stays the kit's dash-free file (unchanged).
- Screenshots (before/after, 2x): docs/design/references/brand-kit/{before,after}-{landing-1280,app-1280,phone-390}.png
- Checks: tsc, lint, 1945 unit tests, build, 83 local specs pass.
- Preview smoke on PR #82 (commit 4ce0f42, SMOKE_REQUIRE_ARI=1, 2 workers): 387 passed, 1 skipped (navigator-crud, needs E2E_NAVIGATOR=1), 0 failed. No retests needed.

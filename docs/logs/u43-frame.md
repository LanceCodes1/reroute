# U43: app frame

Branch `a-u43-frame`, from origin/main bcad410 (after #63 shipped as demo-safe-2026-12-08e). Not touched: src/app/page.tsx, SiteHeader, AskAriPanel and PathBuilder. On Compare and /ari only the label line was removed.

## What changed
- **Sample data label:** it now appears once, in the app header, on every app page, including sign-in, Admin, the 404 page and the loading frame.
  - Exact words: "Sample data, not real opportunities." (`SAMPLE_DATA_LABEL`).
  - Bold plain text, centered in the header from md up. On phones it's a slim full-width strip under the logo row.
  - No box, no card fill, no rounding, and no button, so it can't be dismissed.
  - It's a `div`, not a `p`, so page tests that read a page header's own line (`header p`) never pick it up.
- **Removed from 12 pages:** Programs, program detail, Compare, /ari, Build my stack, Routes, About, What's next, Sign-in, and the three Admin pages.
  - Routes' footer line "Fictional routes built from sample data. Not a promise." stays.
  - The landing page is unchanged and keeps its own labels.
- **Nav:**
  - Ask Ari moved right under Compare in the sidebar.
  - After Admin (or last, for non-admins), the sidebar and the phone's More sheet get a divider (`<hr>`), then What's next and Meet the creator.
- **Highlight:**
  - /about/creator highlights Meet the creator, not About. /whats-next and its children highlight What's next.
  - More is active on both pages.
  - About keeps its own links to both.
- **Static check:** the build route table matches the earlier baseline except `/ari`, which #65 added. No page changed between static and dynamic.

## Tests (written first, watched fail: 23 red, then green)
- New `src/lib/__tests__/appFrame.test.ts` (17 tests). It renders the real frame with Clerk as a stand-in:
  - The label appears once, inside the header and before the page, on 7 paths including the loading frame.
  - It is bold and centered, has no box, and has nothing to dismiss.
  - On phones it is a strip.
  - A file scan proves only the landing page and the header write the label.
  - It checks the sidebar order and divider for everyone and for admins, and the hrefs.
  - The highlight is exactly one item on each of 5 paths, and none on `/whats-nextx`.
- New `e2e/u43-frame.spec.ts`:
  - **1280:** one label on 11 app pages, centered within 2 px, weight 700 or more, no border, radius or fill, and no button in the banner.
  - **1280:** the sidebar order, one separator, and clicking Meet the creator and What's next highlights each.
  - **1280:** About's links are still there.
  - **390:** on 11 pages, a full-width strip under the logo, 40 px or less, bold, with no sideways scroll.
  - **390:** the More order and separator, and the highlight on both pages.
- New `appShell.test.ts` blocks: `EXTRA_NAV`, plus `activeKey` for the two pages.

## Existing tests changed (Lance approved label-location and nav-list changes; same promises, none weaker)
- `appShell.test.ts` navItems order (2 tests): Ask Ari moves under Compare. The items and the Admin-last check are unchanged.
- `appShell.test.ts` moreActive: What's next and Meet the creator join Build my stack, About and Admin. The not-active list is unchanged.
- `aboutView.test.ts`, `whatsNextView.test.ts`, `u40RoutesView.test.ts`:
  - Before: "the page shows the label".
  - Now: "the page doesn't repeat it". appFrame.test.ts proves the header shows it on every app page.
  - Routes still checks its "Fictional routes" footer line.
- `e2e/routes.spec.ts`, `e2e/u39-ari-page.spec.ts`: the label is checked in the banner instead of the page.
- `e2e/whats-next.spec.ts` "not in the main sidebar or bottom nav":
  - It now checks that What's next is in the sidebar and highlighted on its page.
  - It is still not in the phone's bottom bar, because it lives in More.
- Not changed: `e2e/u40-routes-stack.spec.ts:69` (`header p`). It failed once against my first version, where the label was a `p`. I changed the label to a `div` instead of changing that test.

## Checks
- tsc and lint clean. vitest: 1694 passed (119 files). Build OK.
- Full local e2e (built app on port 3100): 181 passed, 1 skipped (navigator CRUD), 0 failed (after the review fix).
- Screenshots checked at 390 and 1280 (Programs, Meet the creator, the More sheet).

## Fresh reviewer: no high
- **Medium, fixed:** the header grew to 57 px from md up because the border moved to the outer element. The sidebar's `100dvh - 3.5rem` then made every desktop page scroll by 1 px.
  - The border now sits on the logo row, and the phone strip has its own bottom border.
  - e2e now checks that the header is exactly 56 px at 1280.
- **Low, checked:** the label is centered on the window, not the content area. A new e2e check at 768 and 1024 proves it never overlaps the logo or Sign in.
- **Low, already covered:** the More sheet's divider and its two links are checked by the 390 e2e test.
- **Low, no change:** Compare's "ask another AI" copy text (`askOutside.ts`) starts with the same words on purpose. It's text you copy, not an on-screen label.

## Light/dark switch plan (not built)
1. **Tokens:** dark values already exist in DESIGN-SYSTEM §1.3. Apply them under `html[data-theme="dark"]`. Light is the default. The landing page stays dark (locked decision).
2. **Remember, no flash:** keep the choice in localStorage (`reroute.theme`). A tiny inline script in `<head>` sets `data-theme` before first paint, and `<html suppressHydrationWarning>` is set. No cookie, so static pages stay static. Blocked storage means light.
3. **Switch:** one header button ("Dark mode", `aria-pressed`), 44 px or more, beside Sign in. On phones it goes in More, so the header stays one row.
4. **Chart and sign-in:** Path Builder's `--path-1..3` already pass 3:1 on both surfaces. Grep for hard-coded hex in charts and swap it for tokens. Clerk gets a dark appearance object, picked from the current theme.
5. **AA:** re-run the contrast script for every pair in both themes, including the label strip, focus ring, chart labels and Clerk fields.
6. **Tests:** unit tests for read and write with storage that is blocked, unknown or missing. e2e: the choice survives a reload, `data-theme` is set before hydration (no flash), 390 and 1280 in both themes, plus the chart and sign-in. Estimate: about 6 to 8 hours.

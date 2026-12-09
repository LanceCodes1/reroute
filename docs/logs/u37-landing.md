# U37 cinematic landing + Home + first stop (Mon Dec 7)

**Task (Lance):** a cinematic landing page: five full-screen story scenes that fade and slide like slides, a gentle scroll snap, a midnight look with a route line drawn as you scroll, and a reusable hover lift. Add-on on the same branch (approved small app-menu change): a Home item, the logo going home, and a check that a fresh visit lands on the landing page. Branch `c-u37-landing` from origin/main `996ca1a`. No data, Ari, auth or app-page changes; no new dependencies (Motion only).

**Built:**
- Five scenes, in order: hero, the problem ("Time is currency."), how it works (3 steps, "No rankings…", the folded "What Reroute is, and isn't"), a compare preview (the demo trio, Sample data label), a final call to action. Each has exactly one amber main button: Explore programs · See sample routes · Why we built Reroute · Open this comparison · Find a paid program. The hero keeps its one outline secondary, "See an example comparison". Copy is reused from the landing page and About (Lance's words). New short lines: "Three programs, side by side.", "Pay first, then where people who went before you actually landed.", "Pick the road that's worth your time.", "Browse paid programs, put two or three side by side, and make your own choice."
- Compare preview numbers: `landingPreview` runs the seed data through `toProgramCard` (formatPay, programOutcomes). The output matches production's Programs page on Dec 7: $22–$28/hr (conditions apply) · 2 of 11; $20/hr · 6 of 7; No cash — Tuition covered · 7 of 8. The page is static, so it uses a fixed as-of date; a test checks that later dates give the same counts.
- Reusable pieces, which other pages can adopt:
  - `components/story/StoryScene` (scroll fade and slide, 40 px max).
  - `RouteLine`: amber into teal, drawn as you scroll. It sits on a sticky, screen-sized layer, so only one screen of SVG repaints.
  - `HeroBackdrop`: a `media` slot for a later image or looping video. The scrim stays on top.
  - `.lift` and `.glow` in globals.css.
  - The pure math lives in `lib/story/storyMotion.ts` and the colors in `lib/story/landingTheme.ts`.
- Midnight look: navy, two small static glows (violet 20% and coral 16%, no loops), and a near-solid scrim with feathered edges behind the words, so no line or glow lowers contrast.
- Hover:
  - Clickable cards and the outline button lift 2 px with a shadow and amber glow, on devices that hover.
  - On phones they press to 98% instead.
  - The amber buttons keep their own lift and press and get `.glow`.
  - Under Reduce Motion only the glow stays.
  - The steps aren't clickable and never move.
- Snap: `y proximity` on the landing only (`html:has(.landing-story)`). The footer's end is a snap point too. There is no snap under Reduce Motion.
- Must-holds:
  - The first HTML has every word, with nothing faded or moved. The effects start only after hydration.
  - Reduce Motion: scenes are fully shown and still, and the route line is drawn whole.
  - Keyboard focus shows the whole scene (`:has(:focus-visible)`).
  - No sideways scroll at 390.
- Home:
  - `HOME_ITEM` (house icon) is drawn first in the sidebar and first in the More sheet. The existing `navItems` and `mobileNav` lists are unchanged.
  - The logo is now `HomeLogo` on the landing header and the app header. Its name is "Reroute home"; a house icon shows on phones only; the tap area is 44 px.
- New `app/manifest.ts`: `start_url "/"`, `display "browser"` (nothing else changes).

**First stop (findings):**
- A fresh visit to https://reroutenav.com returns 200 and the landing page; `www.` and `http://` return a 308 to it. The new e2e also checks the browser view (no cookies), and it already held on production before U37.
- There is no redirect or rewrite in `next.config.ts`. `src/proxy.ts` only runs Clerk on /navigator, /sign-in and /compare (not on "/"), and it redirects nobody.
- Before U37 there was no web manifest, so an installed app started wherever it was added. It now starts on "/".
- Signing out goes to "/" (`afterSignOutUrl`).
- Signing in from Ari returns to the same comparison (`redirect_url`). Signing in from Admin returns to /navigator (the sign-in fallback).
- **Flag, not changed (auth is out of scope):** the header's plain "Sign in" link carries no return address. From any page, including the landing page, it lands on /navigator (Admin) after sign-in, and a non-navigator then sees Admin's "not authorized" message.

**Tests:**
- No existing test changed.
- One copy change avoids a clash: the How scene's button was first "Read about Reroute", and the About spec's loose "About Reroute" link lookup matched it too. It is now "Why we built Reroute".
- New unit tests:
  - `storyMotion` (12).
  - `landingPreview` (6).
  - `landingStory` (16): five scenes in order, one main button each, approved copy, no hidden or moved text in the first HTML, preview numbers from code, lift only on links and buttons, the hero media slot, decorations `aria-hidden`.
  - `liftAndSnap` (13): the hover, press and Reduce Motion rules, 140 ms, proximity snap only, AA contrast of every text color over the glows, the line and the scrim.
  - `homeAndFirstStop` (8).
- New e2e: `landing-story.spec.ts` (16). It covers:
  - 390 and 1440: scenes, main buttons, no sideways scroll, slide-like fades, the route drawing, the snap, and the footer reachable.
  - Reduce Motion, no JavaScript, hover lift, phone press.
  - Home in the sidebar and in More, the logo on 5 pages, and the first stop.
  - Red against the old landing (production): 15 failed. The first-stop check passed, as expected, since it guards existing behavior.
- Found and fixed while testing: a keyboard-focus rule first used `:focus-within`. A mouse press then moved the scene between press and release, so the click missed (the existing "is/isn't" e2e caught it). It now applies to keyboard focus only.
- Results:
  - vitest: 1512 passing (108 files) · tsc · lint · build clean.
  - Local e2e on the production build: 124 passed, 1 skipped, 1 failed (the known local-only signed-in Ari "smoke user over today's limit").
- Not new: without JavaScript the shell's loading frame also shows the app header and bottom nav on the landing page (the AppShell Suspense fallback, the same as before U37).

**Reviewer (fresh, task text verbatim):** no high.
- Medium: the preview uses seed data, while "Open this comparison" uses the live database. If a navigator approves a report or retires a trio program, the landing numbers stop matching. **Lance's call:** I left it (the page stays static, and the numbers match production today).
- Medium: the log, PROGRESS.md and the prompt log weren't committed. **Fixed:** this file and a PROGRESS line (the prompt log now lives in docs/logs).
- Medium: moving scenes could repaint the blurred scrim on cheap phones. **Fixed:** each scene gets its own layer while animating (`will-change`).
- Medium: the route line rebuilt on every phone address-bar resize. **Fixed:** it is now sized from its own `h-svh` layer (ResizeObserver).
- Low: a desktop mouse press on a `.lift` card stayed lifted. **Fixed:** it now presses to 98%.
- Low: the coral glow sat away from the comparison on phones. **Fixed:** it is now part of the comparison scene's backdrop.
- Low: the signed-in header at 390. **Checked:** one line at 390 and 360, no sideways scroll; it wraps to 2 lines at 320 (no sideways scroll).
- Low, accepted:
  - A scene is partly faded while it comes in (only at rest is it 4.5:1+).
  - Scenes slide 40 px against the 6 px page-transition rule (noted in PROGRESS).
  - `display: "browser"` may let some phones ignore `start_url` (not checked on a device).
  - The preview cards show no source or date (the same as the program cards).
  - The fresh-visit e2e reuses the preview-bypass cookie on previews.
- After the fixes: vitest 1512 · tsc · lint · build clean; local e2e 124 passed, 1 skipped, 1 failed (the known local Ari limit).

**Screenshots (outside the repo):** `/Users/lancegonzalez/Projects/reroute-u37-screenshots/` holds each scene at 390×844 and 1440×900, plus /routes with the Home logo.
- Smoke on preview (SMOKE_REQUIRE_ARI=1, PR #61, 2 workers): 125 passed, 1 skipped (N6), 0 failed. Not merged: waiting for Lance.
- Shipped (Lance, Dec 8: approved the 40 px slides and the preview numbers from the sample data file; the header Sign in link is left to Lane A). Tag demo-safe-2026-12-07j appeared after 13 minutes (#60 merged). Merged origin/main in with no conflicts; vitest 1518 · tsc · lint · build clean; local e2e 138 passed, 1 skipped, 0 failed.
- Smoke on preview after the merge-in (SMOKE_REQUIRE_ARI=1, 2 workers): 138 passed, 1 skipped (N6), 0 failed.
- PR #61 merged with a merge commit, `0321a75`; Vercel production deploy succeeded.
- Smoke on production (https://reroutenav.com, SMOKE_REQUIRE_ARI=1, 2 workers): 138 passed, 1 skipped (N6), 0 failed. Merge commit tagged **demo-safe-2026-12-08a** (tag pushed; main not pushed).

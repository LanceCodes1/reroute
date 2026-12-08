# U41 landing scroll story (Tue Dec 8)

**Task (Lance):** three landing items, one commit each, so item 1 can ship alone. STOP after item 1 for Lance's OK. Landing page only, Motion only, no new packages. Branch `c-u41-road` from origin/main `c4ecf77` (#62 merged after U37's `0321a75`). U40 (Routes and stack) stays on its own branch, PR #63, not merged.

## Item 1: THE ROAD

**Built:**
- "How it works" is now one thick amber line (10 px) through four stops, in this order:
  - Browse → /programs: "See what each program pays."
  - Compare → the example comparison: "Put two or three side by side."
  - Ask Ari → the example comparison's `#ask-ari`: "Get the trade-offs in plain words." `/ari` isn't on origin/main yet (checked Dec 8); **recheck before any merge.**
  - Choose your route → /stack: "See your money month by month."
- The line draws as you scroll, and scrolling up pulls it back.
  - Each stop lights when the line reaches it: its hollow ring fills in, both on the line and on the stop's card. Lit and unlit differ by shape, not only color.
  - The lit count re-renders only when it changes, not every frame.
- Wide screens: the line winds through a 200 px middle column, with stops alternating left and right. Phones: a straight line down the left side.
- Every stop is a link (44 px+, `.lift`) from the start, lit or not. One `<ol>` holds them in reading order; the SVGs are `aria-hidden` and ignore taps.
- First HTML: the whole road is drawn and every stop lit, using fixed viewBoxes (wide `0 0 200 520`, phone `0 0 48 448`). Nothing is measured. `lib/story/roadGeometry.ts` computes the path and each stop's share of the line (the curve lengths are summed in code). Motion only changes `pathLength`.
- Kept: "No rankings. No pressure. You decide.", the is/isn't fold, and the scene's one main button ("Why we built Reroute").
- Removed:
  - The three steps.
  - `RouteLine` (component deleted).
  - The landing scroll snap (CSS removed).
  - The footer's public "Admin · Navigator sign-in" link. Admin is still at /navigator and in the app menu for admins.
- Unchanged: the HeroBackdrop media slot, the top bar (not sticky, so it never covers text), and no loading screen.

**Smoothness (390 px, 4× CPU slowdown, Chromium):** 3 top-to-bottom scrolls at about 2.4 screens a second, 315 frames. p50 16.7 ms, p95 16.8 ms, p99 16.8 ms, worst 33.3 ms, 0 frames over 33 ms.

**No scroll hijacking:**
- The landing's own code adds no wheel or touch listeners (unit check on the source).
- In the browser, no listener that could block scrolling (non-passive) is registered. React's own root event system adds passive touch and wheel listeners, which can't block or slow scrolling. Playwright's injected script adds one non-passive `touchstart` for its click checks; the test ignores that one, since it's the test tool.

**Tests:**
- New:
  - `roadGeometry.test.ts` (14): stops and links, fixed viewBoxes, the line passes through every stop, the stops' shares grow, the phone line is straight, the wide line winds, draw and reverse, lit order.
  - `landingRoad.test.ts` (10): the first HTML. Steps and route line gone; the kept parts; four links in order that lift; all lit; ring and fill; both viewBoxes and paths; a thick amber line with nothing hiding part of it; decorations `aria-hidden`; no wheel or touch code; no snap; no footer Admin link.
  - `e2e/landing-road.spec.ts` (12), at 390 and 1440: draw, light and reverse; fill vs ring; links work before they light; no sideways scroll; snap `none`. Also: phone vs wide line; Reduce Motion (whole road, all lit); no JavaScript; no blocking listeners; no Admin link.
  - Red: the new unit files had no module yet, and the e2e was 12/12 red against the old landing (production, read-only).
- **Changed with Lance's approval** (each reason is also a comment at the change):
  - `landingView.test.ts`: "three steps in order, then No rankings" is now the four stops in order, in one `<ol>`, then No rankings. The footer test (line 73) now expects no `/navigator` link.
  - `landingStory.test.ts`:
    - "the steps are not clickable, so they never lift" now reads: the stops are links and lift, and the "No rankings" line isn't clickable and never lifts.
    - The "approved copy" list now has the stop words instead of the step words.
  - `liftAndSnap.test.ts`: the three snap tests now say there is no snap at all (no snap type, no snap points, nothing under Reduce Motion). Same promise that nobody gets stuck, stronger.
  - `e2e/landing.spec.ts`: the three-steps check now uses the four stops' words. The fold check is unchanged.
  - `e2e/landing-story.spec.ts`:
    - The route-line draw and Reduce Motion "drawn whole" checks now use the road's line.
    - The snap check is now "none" (footer still reachable).
    - The no-JS words use "See what each program pays."
    - The "doesn't move on hover" check now uses the "No rankings" line, since the steps became links.
  - `e2e/whats-next.spec.ts:102`: footer link count 3 → 2 (Lance approved in chat). Every other check is unchanged.
  - `e2e/navigator.spec.ts:6`: goes to /navigator directly. Line 11 was left for Lane A.
- Results:
  - vitest: 1611 passing · tsc · lint · build clean.
  - Local e2e on the production build: 151 passed, 1 skipped, 0 failed.

**Reviewer (fresh, task text verbatim, item 1 only):** no high. All existing-test changes are inside the approved list and none is weaker.
- Medium: fixed row heights could overlap with larger text or spacing. **Fixed:** rows are a minimum height (`min-h-[112px]`, `minmax(130px,auto)`), so they grow instead of overlapping. The line's fixed viewBox matches the default heights.
- Low: the wide breakpoint was in px. **Fixed:** it is now `48rem`, the same as Tailwind md.
- Low: the label and the words in a link ran together for screen readers. **Fixed:** there is a space between them.
- Low: the subscription was re-created on each render. **Fixed:** `useCallback`.
- Low: stale "route line" comments. **Fixed** in page.tsx, globals.css and `navigator.spec.ts:3` (a comment only).
- Low, noted, not changed:
  - `routeDrawn`, `ROUTE_START` and `ROUTE_LINE` are now used only by their tests and the contrast test.
  - `landingStory.test.ts`'s decoration test now checks only the glows; `landingRoad.test.ts` covers the road SVGs.
  - After a reload with the road on screen, the line moves to the scroll position once JavaScript loads.
  - The Ask Ari href hardcodes `#ask-ari`; a test pins it to `ASK_ARI_HEADING_ID`.
- After the fixes:
  - vitest 1611 · tsc · lint · build clean.
  - Full local e2e: 149 passed, 1 skipped, 2 failed under load (a 3.8-minute run against the usual 1.6). The two were `landing.spec.ts:7` (waiting for Clerk's "Sign in" link) and `programs-layout.spec.ts:48` (a program page that reads the database). Both passed 6 of 6 when rerun alone.
  - Frame times after the fixes: the same (p50 16.7 ms, p95 16.8 ms, worst 33.3 ms, 0 over 33 ms).

**Screenshots (outside the repo):** `/Users/lancegonzalez/Projects/reroute-u41-screenshots/` has the road at its start, midway and full, plus the full page, at 390×844 and 1440×900.
- **Smoke on preview (SMOKE_REQUIRE_ARI=1, PR #66, 2 workers, once, not rerun): 149 passed, 1 skipped (N6), 2 failed. STOPPED.**
  - `e2e/landing-road.spec.ts:135` (new, no blocking wheel/touch listeners): the preview had 4 non-passive listeners (touchstart, wheel). A one-off read-only check traced them to Vercel's preview-only feedback toolbar, `/_next-live/feedback/feedback.js`, which production doesn't load; none came from our code. The fix would be for the test to ignore that toolbar too, as `keyboard-motion.spec.ts` already does. Not changed yet.
  - `e2e/about.spec.ts:4` (existing, not changed): after clicking the landing footer's "About Reroute", the URL was still `/` (it expected `/about` within 5 s). It passed in both full local runs. The cause isn't known; the run was slow (8 minutes). Not investigated further, per the stop rule.
  - Signed-in Ari gave Ari's take (the Ari gate passed).

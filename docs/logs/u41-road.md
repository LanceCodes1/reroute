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

## Rework (Lance, Dec 8): no blank gaps, a pinned bar, flyers, Meet Ari, more movement

Item 2 (words light up) was cancelled; item 3 (two flyers) is in. No preview smoke and no merge this round.

**Built:**
- **Order:** hero (`min-h-[calc(85svh-4rem)]`: with the 4rem bar, about 85% of the screen, so the flyers peek in, even on small phones) → two flyers → the road → Meet Ari → final call to action.
  - Every other section is as tall as its content, with 48 px above and below it (96 px between sections).
  - The StoryScene fade and slide wrapper is no longer used on the landing, so sections never fade out. "The problem" scene and the three-card preview are gone.
- **"Time is currency":**
  - Lance's sentences now open the flyers section: "Time is currency." and "Most of us need money right out the gate…".
  - "See where the road goes before you spend yours." leads into the Compare button.
  - The is/isn't dropdown stays in How it works.
- **Top bar (`SiteHeader`, the landing's own bar):**
  - Sticky, solid `bg-background`, `z-50`, at least 64 px tall; it can wrap and grow with larger text.
  - `html:has(.landing-story) { scroll-padding-top: 5rem }` and a 16 px `scroll-margin-block` on landing links and controls keep keyboard focus (ring included) and `#anchor` jumps fully below the bar and on screen.
- **Two flyers** (`components/story/Flyers.tsx`, `lib/story/flyers.ts`):
  - CashOut Crew and Peer Support Specialist Scholarship side by side, under "Which one would you take?".
  - Numbers come from `landingPreview` → `flyerCards`, never typed in. The Sample data label and the counts note are there.
  - Both get the same parts and classes (tested); the amber pay tag reads "No cash — Tuition covered" as a plain fact.
  - No green or red, no percentages, no winner.
  - On entering, the flyers spring in, then both pay tags pop at once, then where each one led (one Motion sequence, so the timing is the same).
  - They drift ±14 px with scroll through `useSpring`.
  - Each flyer is a link (`.lift`). The section ends with one Compare button: `/compare?ids=prog-cashout-crew,prog-peer-support`.
- **Meet Ari:**
  - A glowing teal and violet card: "Meet Ari, your AI guide.", plus one sentence: "Ari explains the trade-offs between the programs you compare, in plain words, and leaves the choice to you."
  - A "Sample situation" built from Ari's own three tap questions and answer labels (`TAP_QUESTIONS`, read only).
  - "What Ari helps with": three plain lines.
  - No AI answer is shown. One button, Ask Ari, goes to the example comparison's `#ask-ari` (`/ari` is still not on main; recheck before merge).
- **Movement:**
  - `Reveal` gives the stops and cards a spring entrance (slide 28 px and settle).
  - It runs only after hydration and only for items that start below the fold, so there's no flash. It reacts to IntersectionObserver, never to wheel or touch.
  - Once in, an item stays in. Under keyboard focus it is always shown.
  - Transform and opacity only.

**Smoothness (390 px, 4× CPU slowdown), after the review fixes:** 272 frames. p50 16.7 ms, p95 16.8 ms, p99 16.8 ms, worst 33.3 ms, 0 over 33 ms.

**Tests:**
- Changed with Lance's approval (each reason is also a comment at the change):
  - `landingStory.test.ts`:
    - The order is now hero, flyers, how, ari, start.
    - The scene height check: only the hero is `min-h-[85svh]`; the others have no min height.
    - The main buttons are now Explore programs, Compare these two, Why we built Reroute, Ask Ari and Find a paid program, with their hrefs.
    - The three-card preview tests now cover the two flyers, with the same promises (Sample data label, numbers from code, no percentages or ranking, one link per program that lifts).
  - `e2e/landing-story.spec.ts`:
    - The order and buttons are updated. The section-height check was dropped: the old version said "at least one full screen", which the new design forbids.
    - "Like slides, the one before fades out" is now "sections never fade out or disappear", checked at every position.
    - The hover and press cards are now flyers.
  - `e2e/landing-road.spec.ts:135`: it also ignores Vercel's preview toolbar (`/_next-live/feedback/`), and nothing else.
  - `landingRoad.test.ts` (new in this PR): it ends the how section at the new next section.
- New:
  - `landingFlow.test.ts` (19): flyer ids and numbers from code; the intro sentences; the note; identical flyer parts; no green, red, percent or winner. Meet Ari: heading, sentence, sample situation from the tap answers, the three questions, no invented answer, one button. Also: no StoryScene; section padding 48 px or less; the bar is sticky, solid and h-16; scroll padding; nothing hidden in the first HTML.
  - `e2e/landing-flow.spec.ts` (16):
    - At 390 and 1440: hero about 85%; gaps of 96 px or less; the bar pinned and solid at 4 scroll positions; focus and `#meet-ari` below the bar; spring entrance that stays in; both pay tags within 50 ms of each other, then outcomes; spring drift with the scroll position unchanged; no sideways scroll.
    - Also Reduce Motion and no JavaScript.
    - Red against the old landing (production, read-only): 16/16 failed.
- Results:
  - vitest: 1630 passing · tsc · lint · build clean.
  - Local e2e on the production build: 164 passed, 1 skipped, 3 failed. One was the accepted local Ari daily limit. The other two were my "never fade out" check reading flyers that were still springing in (0.94 and rising); it now waits up to 3 s for them to reach full opacity.
  - After that fix, the landing specs and `demo-polish.spec.ts` passed 90/90 over 2 repeats. The Compare chart reveal measured 658 ms once in a loaded run, then passed.

**Reviewer (fresh, task text verbatim):** no high.
- **Fixed:**
  - Medium: the hero words had lost the scrim, so a future hero photo or video could lower their contrast. They sit on `.story-copy` again.
  - Medium: the scroll padding was in px while the bar is in rem. It is now `5rem`.
  - Medium: the bar's fixed height could let wrapped links spill at large text sizes. The bar is now `min-h-16`, centered, and wraps.
  - Medium: with the bar, too little of the next section peeked in (nothing at 375×667). The hero plus the bar now make 85%.
  - Medium: one e2e check could no longer fail (`scrollIntoViewIfNeeded`). Each main button now has to be fully on screen and below the pinned bar.
  - Low: the "never fade out" check only read section wrappers. It now also checks every entrance item in the sections already passed.
  - Low: a focused flyer could show empty pay and outcome slots. They are now shown under keyboard focus too.
  - Low: Meet Ari had two sentences. It is now one.
- **Lance's call (not fixed; the fix is in forbidden files):** without JavaScript, the visible bar is the app shell's loading frame (from `layout.tsx` and `AppShell.tsx`), which isn't pinned. With JavaScript, the landing's pinned bar replaces it.
- **Noted, not changed:**
  - The ids `flyers` and `meet-ari` appear twice in the static HTML (the existing Suspense copy).
  - Drift can step up to 14 px once if the flyers are already on screen when the page wakes up.
  - Scroll padding and margin are checked in Chromium only, not Safari.

**Screenshots (outside the repo):** `/Users/lancegonzalez/Projects/reroute-u41-screenshots/rework/` has each section and the full page at 390×844 and 1440×900.

## Hero art (Lance, Dec 8): the approved "Four Roads" pictures

U46 was finished first (PR #67, pushed). Then this work went on `c-u41-road`, with origin/main merged in (no conflicts).

**Files:**
- `~/Downloads/reroute-hero-desktop.png` (1672×941, wide) and `reroute-hero-mobile.png` (941×1672, tall) were both opened and checked. Neither has words or logos, and they aren't swapped.
- Copied to `public/hero/` (2.03 MB and 1.96 MB PNG); the originals were left where they were.

**Built:**
- `HeroArt` (`components/story/HeroArt.tsx`) goes into HeroBackdrop's existing media slot, so the slot can still be swapped for a video later.
  - A `<picture>` (Next's `getImageProps` art direction) uses the desktop source from 768 px and the mobile picture as the `<img>` below that, so a phone never downloads the desktop picture.
  - Next makes WebP copies at web sizes. Loading is eager with high fetch priority, alt text is empty, and it fills the hero's fixed box, so nothing jumps.
  - The art is used as it is: only cropping (`object-cover`, plus a position per size). No redraw, recolor or filter.
- The hero's dark box (`.story-copy`) is replaced by a soft fade (`.hero-fade`).
  - Phones: dark at the top, over the calm sky where the words are; clear lower down, where the roads are.
  - 768 px and up: dark on the left, clear to the right.
  - Both fade into the page at the bottom. No other section used the box.
- The words and buttons are unchanged.
  - Phones: they sit at the top.
  - 768 px and up: they sit left; 768–1023 px gets a narrower column and a crop of the picture's calm left side.
  - The Sample data pill has a solid background, so its small text doesn't depend on the picture.
  - The old drawn road (`night-road`) no longer shows in the hero.
- Every landing Ask Ari link now goes to `/ari` (live on main). The road's stop and Meet Ari share `ASK_ARI_HREF = ARI_PAGE_HREF`.

**What a device downloads (local production build):**

| Device | Picture | Size |
|---|---|---|
| Phone 390 @3x | mobile, 1200 px WebP | 121 KB |
| Phone 390 @2x | mobile, 828 px WebP | 99 KB |
| 768 @2x | desktop WebP | 132 KB |
| 1440 @1x | desktop WebP | 132 KB |
| 1440 @2x | desktop WebP | 132 KB (Next doesn't upscale past the 1672 px original) |

**Contrast over the real picture** (lowest pixel behind each line of words, words hidden for the shot):

| Size | Sample data label | Headline | Lead | Explore programs | See an example comparison |
|---|---|---|---|---|---|
| 390×844 | 6.21 | 16.51 | 11.32 | 10.90 | 12.88 |
| 768×1024 | 6.21 | 14.03 | 12.12 | 10.90 | 12.88 |
| 1280×800 | 6.21 | 14.15 | 12.12 | 10.90 | 12.88 |
| 1440×900 | 6.21 | 15.96 | 11.45 | 10.90 | 12.88 |

**Lowest: 6.21** (the Sample data label). AA needs 4.5 for normal text and 3 for the large headline.

**Tests:**
- New: `e2e/landing-hero-art.spec.ts` (13). At 390×844, 768×1024, 1280×800 and 1440×900:
  - only the right picture downloads (the other never does), eager with high priority and empty alt;
  - it fills the hero, with layout shift under 0.02, no sideways scroll, and the next section peeking in;
  - AA over the real picture at the brightest spot behind each line of words and each button.
  - Also Reduce Motion: nothing in the hero moves.
- Watched it fail first: 13/13 on the build without the art.
- Fixes to my own new test while building:
  - The text color came back as `oklab(…)`, so it is now read through a canvas.
  - It measures behind each line of words, not the empty part of the element box.
  - Button color transitions are turned off while measuring.
- **Changed existing tests** (each reason is also a comment at the change):
  - `landingView.test.ts:81` required the drawn road (`night-road`); it now requires the real road picture, both versions. Lance approved hero art checks in his first message for this task. His latest message approves only "a test that requires the old dark box", so **this one is flagged for his OK.**
  - The Ask Ari link checks (`roadGeometry.test.ts`, `e2e/landing-road.spec.ts`) now expect `/ari`. Main removed `JumpToAri`, so the `#ask-ari` anchor is gone. This follows his "point this page's Ask Ari links to /ari".
  - No test required the old dark box, so none changed for that reason.
- **Results:**
  - tsc · lint · build clean; vitest 1696 passing.
  - Landing specs (`landing`, `landing-story`, `landing-road`, `landing-flow`, `landing-hero-art`): 60 passed. No full smoke, per the task.

**Screenshots (outside the repo):** `/Users/lancegonzalez/Projects/reroute-hero-screenshots/` has the hero at 390×844, 768×1024, 1280×800 and 1440×900.

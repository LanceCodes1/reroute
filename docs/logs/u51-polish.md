# U51 polish, round 1 (Tue Dec 8)

**Task (Lance):** landing road at night and no flyer pins; the Sample data label on the right of the app header; a sample contact card on each program page; Build my stack panels like the landing's Meet Ari panel; an admin "How this works" guide. Both modes, AA, keyboard, Reduce Motion. Never glow one program over another.
- Branch `c-u51-polish` from `origin/c-u50-theme`, then merged `origin/main`. One conflict, in `globals.css`: both sides only added rules (U50's lift and title glow, U41's landing rules and hero fade), so both were kept.
- The PR targets main. No new packages, no database changes. The Ari page, Compare and RoutesView are untouched (round 2).

**1. Landing**
- Flyers: the amber pin dot is gone, along with the extra top padding it needed.
- The road (`Road.tsx`), bottom to top:
  - a soft amber glow (blurred);
  - a faint amber edge track that is always visible;
  - the amber edges, lit as you scroll (`data-road-line`, the same line the U41 tests measure);
  - dark pavement (`#1E2A35`, 30 px wide on wide screens, 22 px on phones);
  - a dashed Canvas center line;
  - the stop rings;
  - a small light at the tip of the lit road. It moves only with scrolling, with no loop.
- Same four stops, words and links. On phones the road stays in its 48 px column, with no sideways scroll.
- Reduce Motion and the first HTML: the whole road is lit, every stop is lit, and there is no travelling light.

**2. Sample data label**
- From md up it sits in the header row on the right, just left of the Dark/Light switch, then Sign in/out. It isn't centered any more.
- It is the same element as before: bold, 14 px, plain text, no box, not a button, never dismissible.
- On phones the row wraps, and the label becomes the same slim full-width strip under the logo row.
- The header is still 56 px from md up. It is written once, so a page still holds exactly one label.

**3. Contact this program**
- `src/lib/programContacts.ts` holds one made-up contact per sample program id (all 25).
  - Each has a staff role, never a person's name.
  - Phones run 555-0101 to 555-0125, all different.
  - Emails are at made-up `.example` addresses built from the sample org names, which are already fictional.
- `ProgramContactCard` shows "Contact this program", then "Sample contact, not real", then Role, Phone and Email as plain text. There are no `tel:` or `mailto:` links.
- The program page asks phones not to auto-link numbers or emails (`formatDetection`).
- A program with no contact (for example one an admin adds later) says "Contact not listed yet."

**4. Build my stack**
- The two program panels and the result use `.stack-panel`:
  - a teal-to-violet edge and a soft teal outer glow, like Meet Ari;
  - 24 px radius, 2 px border, roomier padding (24 to 32 px);
  - each panel's legend gets an amber "1" or "2" badge.
- The badges are hidden from screen readers, so the group names are still "First program" and "Second program (takes over)".
- The glow is on the edge only, and text sits on the plain `--card` color, so AA is the same as before.
- Both panels look the same. Nothing lifts except the existing buttons, which already did.
- Same numbers and words.

**5. Admin guide**
- `AdminGuide` is a `<details>` with "How this works" at the top of the admin tools. It renders inside `NavigatorGate` after the server's `isNavigator` check, so only admins get it.
- It is open the first time. Closing it is remembered in this browser (`reroute.adminGuide`). If storage is blocked, it is open and still works for the visit.
- Each step checked in the code first:
  - Pending reports are `status: "pending"`, oldest first (`navigator/page.tsx`).
  - Approve and Reject only change reports that are still pending (`reviewReportAction` → `reviewReport`).
  - Only approved reports count: `programOutcomes` skips non-approved, and every public query filters `status: "approved"`.
  - Edit, Confirm (stamps `lastConfirmedAt`), Retire (hidden from public pages) and Un-retire exist.
- No access rules or actions changed.

**Tests**
- **New, red first:**
  - `u51Polish.test.ts` and `u51Label.test.ts` failed first: the modules didn't exist, and the label was still centered.
  - `e2e/u51-polish.spec.ts`:
    - At 390 and 1280: no pin dots; pavement narrower than the lit edges; a dashed center line; the light moves down as you scroll and back up when you scroll up.
    - The contact card at 390 and 1280 (sample, no links).
    - Stack panels in both modes: badges 1 and 2, the teal glow, roomy padding, no movement on hover, AA text.
    - The label at 768, 1024 and 1280, sidebar open and closed, both modes: clear of the logo, 4 to 24 px left of the switch, on the right half, inside the 56 px header, bold, 14 px or smaller, no box, not a link or button, 4.5:1 or better.
    - Signed out, `/navigator` has no guide.
    - Reduce Motion: no light, all stops lit.
- **Changed with Lance's approval ("where the label sits")**, each with the reason as a comment at the change:
  - `appFrame.test.ts:53`: `md:left-1/2` (centered) became `md:order-none` (in the row, on the right).
  - `e2e/u43-frame.spec.ts:26`: "centered on the screen" became "just left of the switch (4 to 24 px)". The test title changed to match.
  - No other existing test changed. The road's existing tests (`landingRoad.test.ts`, `landing-road.spec.ts`) pass unchanged.
- The admin guide has no signed-in e2e: the admin e2e is opt-in and writes to the shared database. Its unit tests cover the role-check placement, the steps and the remembered state.
- **Results:**
  - vitest 1841 · tsc · lint · build clean. Static pages are still ○.
  - Affected specs against the local production build:
    - u51-polish, u43-frame, landing-road and theme: 51 passed.
    - bottom-nav, keyboard-motion, landing-flow, landing-hero-art, landing-story, landing, navigator, navigator-regular-user, program-card, programs-layout, stack, u36-stack-detail, u40-routes-stack, u46-stack and demo-polish: 123 passed.
  - One first-run failure in my new label check (a 25.5 px gap measured mid-hydration) passed 4/4 alone. The check now waits for the header to settle (`toPass`).

**Screenshots (outside the repo):** `/Users/lancegonzalez/Projects/reroute-u51-screenshots/`, 20 files:
- light and dark Programs, a program page's contact card, and Build my stack at 390 and 1280;
- the header strip at 768 and 1024 in both modes;
- the landing road mid-scroll and the flyers at 390 and 1280 (the landing is always dark).

The admin guide isn't in the screenshots, because it needs an admin sign-in.

**Reviewer (fresh, task text verbatim):** no high, no medium.
- **Fixed:**
  - Low: each layout's road had its own travelling light, so the hidden one also measured its path on every scroll. Now only the visible road has the light.
- **Noted, not changed:**
  - An admin who closed the guide sees it open for a moment after loading, then it closes. The choice is still remembered.
  - The blurred glow redraws as you scroll (a performance risk on low-end phones). Reduce Motion is unaffected.
  - `u43-frame:26` finds the switch as the header's only button, so it works signed out only. This matches the existing check two lines below.
- After the fix: vitest 1841 · tsc · lint · build clean. u51-polish, landing-road and landing-flow: 44 passed.

**Release 2 blocker: `landing-hero-art.spec.ts:120` at 390x844 fails on the preview (Dec 8). Not our code.**
- Ran the test once on the U51 preview and once on reroutenav.com, `--trace=on`. Preview: 390 fails ("Explore programs", lowest 1.01, needs 4.5); 768, 1280 and 1440 pass. reroutenav.com: all four pass (390 scores 10.90).
- Proven: on the preview, a `<vercel-live-feedback>` element (Vercel's preview toolbar, z-index 2147483647) draws a dark round bubble on the right end of the amber button, about x 347-382, y 422-458. `elementFromPoint(362, 440)` returns that element, not our link. The test measures the button's pixels in a screenshot, so it reads the bubble's dark color (nearly the same as the button's text) and scores 1.01.
- Proven: the button is the same on both hosts: rect 16,410,358x56; amber background; dark text; nothing of ours on top. Production has no toolbar element. Our source has no reference to it (grep of `src`, `package.json`, `next.config`).
- Guess (not tested): the bubble shows because the preview is opened with a Vercel session/bypass cookie. It sits at the right edge, so only the 390 width (button runs to x 374) overlaps it.
- Decision: no app change, no test change (the 4.5 threshold is untouched). Screenshots and probe: `/Users/lancegonzalez/Projects/reroute-u51-hero-debug/`.

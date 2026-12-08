# U42: sign-in

Branch `a-u42-sign-in`, from origin/main c4ecf77 (after U38 shipped as demo-safe-2026-12-08b). No access-rule changes. Files I didn't touch: src/app/page.tsx, Compare, /ari, RoutesView, StackBuilder and AskAriPanel.

## 1. Where you land
- **Header Sign in → back to the page you were on**, including its ?ids. `src/lib/signInReturn.ts` is new, and `ariInvite.ts` is unchanged.
  - Only same-site paths pass. A path must start with one `/`, with no `//`, no backslash and no control characters, and must still be on this site after URL parsing. Sign-in pages never come back, so there's no loop.
  - On /sign-in itself, the link keeps that page's safe `redirect_url` and drops a hostile one.
  - 34 unit tests, including hostile values: other sites, `//host`, `/\host`, tab and newline tricks, `javascript:`, `data:`, values over 2,000 characters, and non-strings.
- **AuthLink:** the link only renders in the browser once Clerk has loaded, so it reads the address there.
  - Next updates the address bar after it renders a new page, so an effect re-reads it after each render. The first version missed this, and an e2e test caught it.
  - A plain click re-reads the address once more, in case only the query changed.
- **Static pages stay static:** the build's route table is identical before and after (diff empty).
- **Bare /sign-in → /**, for both sign-in and sign-up (`fallbackRedirectUrl` and `signUpFallbackRedirectUrl`).
- **Admin's own Sign in** passes `redirect_url=/navigator` (`ADMIN_SIGN_IN_HREF`).

## 2. Look
- **Clerk colors:** set with Clerk's `appearance` option in Reroute's light palette (`src/lib/signInAppearance.ts`).
  - Amber primary button with a dark label, 52 px tall.
  - 48 px inputs with a 3:1 edge. Clerk draws control borders as a shadow, so the edge is set there.
  - Burnt Amber links: amber text on white would fail contrast.
  - A solid 3 px focus outline, error color #B3261E, and Reroute's fonts.
- **Contrast:** tested with `contrast.ts`. All text passes 4.5:1 and the control edges pass 3:1.
- **Intro line** above the box: "Sign in for live answers from Ari. You can browse and compare without an account."
- **Kept:** the Sample data label and "Secured by Clerk".
- No new packages, and no ids, keys or Clerk domains anywhere, so it looks the same on Development and Production keys.

## 3. Our forms under real typing
- **Fix: a request that never arrives** (offline, blocked or dropped) used to throw to the error page and lose what was typed.
  - **Who was affected:** the report form and Add or Edit Program.
  - **What it does now:** `keepOnFailure` catches only network failures (fetch's TypeError) and keeps every field. Server errors, old tabs after a deploy, and Next's redirect still behave as before.
  - **Report form message:** "Couldn't reach Reroute, so this may not have been saved. Check your connection, then press Send report again."
  - **Program form message:** adds "and the program list … if it isn't there", because a lost answer after a save could otherwise lead to a second Add.
  - **Proof:** with the fix removed, the e2e test went red.
- **Report form** (browser, every POST blocked and counted, so no rows were written):
  - A failed send shows the message and keeps month, year and answer: 1 request.
  - A double-click sends 1 request.
  - Sending with nothing picked never shows the error page or a saved report.
- **Add Program** (Vitest, a navigator with Clerk and Prisma as stand-ins, no real writes):
  - Hyphens, apostrophes, accents and emoji save as typed.
  - Only spaces gives "Program name is required.", writes nothing, and returns every typed field.
  - Text over the limit gives "Description must be 500 characters or fewer." and returns the long text whole.
  - A double-click is stopped by the button's disabled-while-saving state (same pattern as the report form, which the browser test covers).
- **Ari's note** (browser, read only, since Lane B owns AskAriPanel):
  - Real text plus a failed ask plus a double-click: 1 request, Ari's "taking too long" message, and the note kept.
  - Over 300 characters stops at 300.
  - Only spaces is allowed and the note is kept.
- **Flags, not fixed:**
  1. **Program name limit:** counts emoji as 2 characters. A 70-emoji name is refused as "over 120 characters". The message is still clear.
  2. **Ari's note cut:** `cleanNote` cuts at 300 UTF-16 units, so a pasted emoji at the edge can be split in half. The browser's 300 limit makes this rare. It's in src/lib/ari, so I didn't change it (Lane B / Ari).

## 4. Sign-in edge cases (automated: only what we own)
`e2e/sign-in.spec.ts` (8 tests). Clerk's screens are never driven and no accounts are created. The signed-in tests use the existing smoke user through Clerk's testing helper.
- **Return addresses:** /compare?ids (all three ids come back) and a program page. After moving to another page, the link follows. Admin's link returns to /navigator.
- **Hostile `redirect_url` on /sign-in:** the link drops it and the page stays on this site.
- **Back and refresh on /sign-in:** the page and its return address are kept, and Back returns to /programs.
- **Sign out, then Back:** the header shows Sign in, and a reload shows "Sign in to use Admin · Navigator tools."
- **Two tabs:** sign in on one and the other is signed in. Sign out on one and the other is signed out after a reload, with the right return address.
- **390 px:** no sideways scroll, and Continue is 52 px tall and inside the screen.

Local (Clerk Development keys, my own dev server on port 3100): 8 of 8 passed, twice each.

## Phone checklist for Lance (about 15 minutes, on reroutenav.com after merge, or the preview link)
Start signed out. Use a private tab for each part.
1. **Return to Ari (2 min):** Compare → pick three → Ask Ari → "Sign in for Ari's full take" → sign in. You land back on the same three programs.
2. **Header return (1 min):** open a program page → Sign in (top right) → sign in. You land on that program.
3. **Bare /sign-in (1 min):** type reroutenav.com/sign-in → sign in. You land on the home page, not Admin.
4. **Admin (2 min):** as the admin account, /navigator → Sign in → you land on /navigator. Sign out → Back. The page must not show Admin tools; a reload shows the sign-in prompt.
5. **Email formats (2 min):** try `name+test@gmail.com`, `NAME@GMAIL.COM`, a typo like `name@gmail` and a trailing space. A clear message for bad ones; good ones get a code.
6. **Codes (3 min):** enter a wrong code (clear message, can retry). Wait for the code to expire or use an old one (clear message). Tap Resend: only the newest code works.
7. **Google (2 min):** Continue with Google → cancel on Google's screen. You're back on /sign-in, not an error, and can still sign in.
8. **Sign-up (2 min):** sign up from the Ari link with a fresh email. After the code, you land back on the comparison. A bare /sign-in sign-up lands on the home page.
9. **Look:** Reroute colors, the intro line, "Sample data", "Secured by Clerk", nothing cut off at phone width.

If any step lands somewhere else, note the step and the address bar. Production uses Clerk Production keys; a Clerk dashboard setting (such as a forced redirect) can override these fallbacks, so step 3 is the one to watch.

## Fresh reviewer: no high
- **Clerk's own check:** Clerk validates `redirect_url` too (same origin only, dangerous schemes blocked), so a hand-made `/sign-in?redirect_url=https://evil` is safe with or without our helper.
- **Medium, fixed:**
  - The first version caught every error and said "nothing was saved". A save whose answer was lost could then lead a navigator to add the same program twice.
  - Now only network errors are caught, the wording says "may not have been saved", and the program form says to check the list first.
  - A test proves a server error still goes to the error page. With the narrower catch, the browser tests still pass.
- **Low, fixed:** middle-click and Copy link now re-read the address too.
- **Low, not changed:**
  - The `#hash` rides along in the return address (works, but untested in Clerk).
  - The e2e hostile test checks our link and origin, not Clerk's redirect after a real sign-in.
  - The `homeAndFirstStop` check is a text match on prop order.

## Existing tests changed (Lance's OK)
- `e2e/navigator.spec.ts:11`: Admin's Sign in is `/sign-in?redirect_url=%2Fnavigator` (approved in the task).
- `src/lib/__tests__/homeAndFirstStop.test.ts`: "signing in from Admin comes back to Admin" pinned `fallbackRedirectUrl="/navigator"`. Changed to check Admin's link and the new `/` fallback (approved Dec 8, when asked).

## Checks
- tsc and lint clean.
- vitest: 1640 passed (114 files).
- build: route table identical to main's.

## Preview smoke (once, SMOKE_REQUIRE_ARI=1)
https://reroute-git-a-u42-sign-in-lance-codes-1.vercel.app: 152 passed, 1 skipped (navigator CRUD), 0 failed. All 8 sign-in and 5 form tests passed on the preview.

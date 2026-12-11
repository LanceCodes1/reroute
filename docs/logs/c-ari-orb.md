# Ari orb (Phase 1) — branch c-ari-orb, from origin/main b45cf14

Lance, Dec 10: a small violet orb on every screen opens the EXISTING Ask Ari in a panel. Phase 2 (Voice Ari) is plan-only and waits for Lance's decisions (sign-in requirement, cost cap).

## Built
- `src/components/AriOrb.tsx` + `AriOrb.css` (own stylesheet), `AriOrbMount.tsx` (the off switch), `src/lib/ariOrb.ts` (pure rules), `src/app/ari-orb/actions.ts` (`ariOrbPrograms`).
- Shared files: only `src/app/layout.tsx`, +2 lines (an import and `<AriOrbMount />`). AppShell, appShell.ts, SiteHeader, CompareDash, proxy.ts, homeAndFirstStop.test.ts: untouched. Ari's prompt, checks, limits and numbers: untouched. No existing test changed.
- Orb: 56 px violet, bottom-right, bobs gently (only when Reduce Motion is off). Sits above the phone bottom nav and, on Programs pages with picks, above the Compare bar (4.9 rem lift). Gone on /ari, /sign-in, /navigator/*, and while the phone More sheet or the page guide is open.
- Panel: `role=dialog`, modal, focus moves in and is trapped, X / Escape / outside tap close it with a shrink back to the orb and focus returns to the orb. Genie grows from the orb's corner; no transition under Reduce Motion. Panel holds the Sample data label, Ari's intro line, the programs and the unchanged `AskAriPanel`. The landing panel wears the dark colors.
- Greeting "Want me to walk you through it?": landing only, once per visit (sessionStorage), after 2 s for 8 s, in a polite live region.
- Off switch `ARI_ORB_DISABLED=1`: renders nothing. It is read in the server layout, so a change takes effect on the next deploy.
- Programs for the panel: the ids in `/compare?ids=`, else 2–3 picks from this tab, else the example trio. `ariOrbPrograms` (server): at most 3 well-formed ids, active programs only, `{id, name}` only; fewer than 2 active, bad input or more than 3 ids → the example trio; trio unavailable → a plain message.

## Must-hold 1: signed in from pages Clerk's proxy does not cover
- Problem (proved first): from `/`, `/programs` etc. the Server Action POSTs to a page the Clerk proxy does not run on, so `auth()` throws "can't detect usage of clerkMiddleware()" and the action fell back to the quick summary for signed-in people. Test written first (`askAriFromOrbPages.test.ts`, stand-ins for Clerk, database and model): red for the signed-in case.
- Fix WITHOUT widening the matcher: `src/lib/ariAuth.ts`. If (and only if) `auth()` throws that exact error, the session is read from this request's cookies with `clerkClient().authenticateRequest(…, { acceptsToken: "session_token" })`; only `isSignedIn` counts (handshake, expired or no session means signed out). Any other `auth()` error still throws as before. The only change in `actions.ts` is that one auth line.
- Proof: unit tests (stand-ins) plus e2e on a real production build with the Clerk test user: on `/` and on `/programs`, from the orb, the result is Ari's take, not the quick summary (these two e2e tests make the same real Ari call the Ari smoke makes).
- Known limit (reviewer, Medium; not fixed): Clerk's session token lasts about 60 s. On a page without the proxy nothing refreshes it, so a tab left idle or in the background can send an expired `__session`; then the server sees "signed out" and the person gets the quick summary even though the page still shows signed in. Reloading fixes it. A fix would mean widening the proxy matcher (not changed, per Lance) or a "refresh and retry" state.

## Reviewer (fresh agent): no highs
Fixed: stale programs shown while new ones load (data cleared on a key change); a proxy's comma list in `x-forwarded-host/proto` (first value used, test first); the greeting and orb wear dark colors on the landing page. Left: the expired-token case above; the genie origin on reopen (cosmetic); more than 3 ids in a `/compare` link falls back to the example trio (by design); a fixed 4.9 rem lift if the Compare bar's text wraps on a very narrow phone.

## Checks
- tsc, lint clean; vitest 2070 passed; build clean.
- Orb e2e (`ari-orb.spec.ts`, 390 and 1280, light and dark): 35 passed (open/close three ways, focus return, Tab trap, Enter, quick summary in the panel, sign-in return with ids, no overlap with the Compare bar, bottom nav or sidebar, Reduce Motion, page guide and More sheet hide it, greeting once, signed-in Ari's take on `/` and `/programs`).
- Off switch: one local build with `ARI_ORB_DISABLED=1`: `ari-orb-off.spec.ts` 2 passed (no orb, panel or greeting).
- Whole e2e suite on a local production build (2 workers): 467 passed, 1 failed, 5 skipped. The one failure was `u43-frame.spec.ts` "every app page" on `/stack` (label-to-switch gap 25.5 px against a 24 px limit); the header is untouched, and run alone 3 times it passed 3 of 3: a timing flake under 2 workers, not an orb problem.
- Test-environment notes: Playwright will not click a moving target, so the orb specs run with Reduce Motion on except the bob test (a user can click a bobbing orb; the bob is 3 px).
- Bug found by the e2e first run: the very first open fetched nothing when there were no picked ids (the empty key equaled its starting value). Fixed (`wantKey` starts null) and a failed fetch now shows the message.

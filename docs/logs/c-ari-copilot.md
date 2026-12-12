# Ari Copilot (Phase 1, text) — branch c-ari-copilot, from c-ari-orb (PR #90)

Lance, Dec 10: Ari becomes "Ari Copilot", a small spark that drives the app by text (voice is Phase 2 and 3, each its own PR, waiting for Lance's go). Kept from #90: the `ariAuth` sign-in fix, the idle-tab session refresh, the off-switch pattern, keyboard/focus, no overlap.

## What it is
- Look: sketch A (peeking four-point spark, two dot eyes, drawn in SVG; Lance left the sketch choice blank, A was my recommendation). Bottom-right, about a third off screen until hover, focus or tap. Light speech bubble, 320 px max, theme-aware card colors. Reduce Motion: no slide, no fade.
- Pages: Browse (and a program's page), Compare, Build my stack, Sample routes, Send a flyer. Not on the landing page, About (and the creator page), What's next, Admin, sign-in or /ari.
- Signed out: the page guide's own steps (`src/lib/guide`) plus "Sign in to let Ari drive". Signed in: starter taps per page, a text box, the reply, a visible "Ari is opening …" line, a Back button, and an offer button (for example "Open Compare").
- Brain: `POST /api/copilot` (`src/app/api/copilot/route.ts`, maxDuration 15). Claude Haiku 5.5 (`COPILOT_MODEL` to change) is forced to call ONE tool from a fixed list: go_to, pick_programs, open_compare, open_stack, open_flyer_drop, open_ask_ari, explain_page, refuse. The server (`resolveToolCall`) validates the call, matches program names to ACTIVE programs only, and builds every address from fixed templates. The browser re-checks the address (`allowedHref`) before it follows it.
- Words: the model's sentence is used only if `checkReply` passes (at most two short sentences; no digits, $, %, spelled-out numbers, links or ranking words). Otherwise a fixed line is used (a fixed explanation per page, so it is still useful). "What should I take?" always gets "I don't pick for you, but I can show you how they compare." and Compare opens. The person's text goes in the user message inside `<request>` tags (tags stripped from their text); page notes and program names go in the system prompt; page notes carry no numbers so the model has none to copy.
- Lance's four fixes: (1) `open_flyer_drop` opens /flyer-drop (participants, photo, sample tray); (2) `open_ask_ari` pre-fills the note on /ari (`?ids=…&q=…`, `ariPrefillNote`, `AskAriPanel` got one optional prop `initialNote`) and never sends it; (3) `pick_programs` writes this tab's compare picks (same sessionStorage store and change event as the Compare bar); (4) every action shows "Ari is opening …" and a Back button (Back restores the earlier picks and page).
- Access and caps: signed in only (`ariUserId`, same as Ask Ari; the Clerk proxy matcher is untouched); 30 a day per person (Clerk private metadata key `copilot`, no database change), 8 a minute per person and a global daily ceiling of 1500 (in memory, per server instance, best effort; the model account's own spend limit is the hard stop). Fail closed: if the daily count can't be read, no model call. Off switch `ARI_COPILOT_DISABLED=1` (renders nothing; route returns 404).

## Existing tests that had to change — STOP and ask (Lance)
The spark replaces the orb in the layout (`<AriOrbMount />` → `<AriCopilotMount />`). That breaks tests that pin the orb on the page. Nothing was changed; waiting for Lance's OK.
- `src/lib/__tests__/ariOrbView.test.ts` test 7 ("the layout mounts it with one import and one line"): pins `AriOrbMount` in layout.tsx. Red now.
- `e2e/ari-orb.spec.ts` (33 of its tests fail on the local build; they look for the orb) and `e2e/ari-orb-off.spec.ts` (skipped unless built with ARI_ORB_DISABLED=1).
- Proposal: retire the orb's layout test and the two orb e2e specs (the orb components and unit tests stay in the repo, unmounted), because the spark replaces the orb. Not done: Lance decides.

## Checks (local, before any push)
- tsc, lint clean; vitest 2361 passed (1 red: orb layout test above), 2 skipped (live exam); build clean.
- E2E on a production build, port 3100, signed-in Ask Ari tests excluded: 472 passed, 34 failed = 33 orb-spec + 1 `r2-ari` "no picks says it's an example" at 390 (passed alone, a load flake), 3 skipped. New `ari-copilot.spec.ts`: 37 passed (stand-in answers in the browser; no real model calls).
- Reviewer (fresh agent): no highs. Fixed: tag-wrapper escape, forged history (history is now quoted text in the person's own message), reply-word gaps, Back/offer undo and focus, Escape layering, bad %-path, program-name control characters, request body size. Left (by design): the per-minute and global caps are in memory per server instance (the model account's spend limit is the hard stop); the daily count race is bounded by the 8/minute cap.

## Live exam (opt-in `COPILOT_LIVE=1`, real Haiku 5.5, caps and sign-in stubbed)
- Development runs: 23/25, then 24/25 after the first fixes (page notes without numbers; per-page safe explanations; "side by side" means open Compare; #9 expectation corrected: a fixed refusal line counts, Browse as the neutral page is fine). Every request under 1.4 s. The official single run is still to do after Lance's OK and the push.

## Orb tests retired (Lance OK, Dec 11)
Reason: the spark copilot replaces the orb in the layout, so tests that pin the orb on the page can no longer be true.
- Removed `ariOrbView.test.ts` test 7 (layout mounts AriOrbMount).
- Removed `e2e/ari-orb.spec.ts` and `e2e/ari-orb-off.spec.ts`.
- Orb components and their unit tests stay in the repo, unmounted. Delete the orb files after Demo Day.

## Preview smoke #1 (head 4b-orb-tests commit, SMOKE_REQUIRE_ARI=1, 2 workers)
507 tests: 502 passed, 2 failed, 3 skipped. Both failures: `ari-copilot.spec.ts` "signed out: page guide… Escape closes" at 390 dark and 1280 dark. Alone 5x each: 9 of 10 passed, so not a pure load flake. Cause found: the spark was LAST in the DOM, so Tab from it left the page and Escape never reached the document. Fix: the spark now comes before the bubble in the DOM (Tab from the spark enters the open bubble; layout unchanged, the bubble is absolutely placed). Also the peek test now waits for the spark to be visible before measuring (it measured too early under load). 40/40 on the debug repeat after the fix.

## Official results (Dec 11)
- Preview smoke #2 (new head, https://reroute-git-c-ari-copilot-lance-codes-1.vercel.app, SMOKE_REQUIRE_ARI=1, 2 workers, once): 507 tests, 504 passed, 0 failed, 3 skipped (by design). No retests needed.
- Official live exam (real Haiku 5.5, COPILOT_LIVE=1): 25/25, slowest request #6 at 1235 ms, none over 3 s. Demo Day script x5 rounds: all passed (phrases are my guesses until Lance sends his script).

## Feel pass (Lance, Dec 11): "still feels like it pops up"
- Spark is now a small character: 36 px (was 64), violet, code-drawn, half hidden at the bottom-right edge, two eyes that blink every 6 s, a small smile. Steps fully in on hover, focus or when open.
- It never opens on its own. First visit to each kind of page in a session: one hello of 8 words max (e.g. Browse: "Want a quick tour of this page?"), shown after 0.6 s, fades over 4 s, then gone. Stored in sessionStorage `reroute.copilotGreeted.v1`. Reduce Motion: no blink, no fade (the hello still appears and goes at 4 s).
- Hidden on /, About, What's next, Meet the creator (unchanged, tested).
- Tapped: compact sheet, 320 px wide (under the 360 cap), max 50% of screen height with its own scroll; Close button and Esc both work.
- Existing test changed, with Lance's direction: the peek test "still mostly on screen: x < width - 24" is now "half of it in view: x < width - 16", because the spark is 36 px and half hidden by design. Nothing else loosened. New tests: character size/eyes/smile, hello (first visit, 8 words, never opens, fades, not again, new page greets), sheet size + Close, no blink/fade under Reduce Motion. Unit tests: greeting.test.ts.

## Final checks on head 830990d (Dec 11, after Lane B's smoke ended)
- Signed-in Copilot browser tests on the preview: 20 passed.
- Full preview smoke (SMOKE_REQUIRE_ARI=1, 2 workers, once): 520 tests, 517 passed, 0 failed, 3 skipped by design. No retests needed.
- Official live exam (real Haiku 5.5, COPILOT_LIVE=1, runs the real request path in-process; the HTTP route's 8/min cap would block 25 phrases): 25/25, slowest #14 at 985 ms, none over 3 s; Demo Day script x5 passed.

# Prompt Log — Reroute

Milestone entries: what was asked, what was done, and what was verified. **From Dec 7, 2026, new entries go in [docs/logs/](logs/), one file per task** (for example [u19-meet-the-creator.md](logs/u19-meet-the-creator.md)); this file is no longer added to.

Earlier entries moved unchanged to [docs/logs/](logs/):
- S1 through C1 (Weeks 10–12; 35 entries, 1,037 lines): [prompt-log-2026-w10-w12.md](logs/prompt-log-2026-w10-w12.md)
- Data fill through U28 (Dec 4–6, 2026, W12; 22 entries, 1,050 lines): [prompt-log-2026-w12-dec4-6.md](logs/prompt-log-2026-w12-dec4-6.md)

## C-smoke: 2 Playwright workers against a remote site (Sun Dec 6, 2026, W12)

**Prompt:** When SMOKE_URL is a remote site (preview or production), run Playwright with 2 workers instead of 5; local runs keep the default. Also bring `docs/design/PROGRESS.md` up to date (U21 ticked, current pin rules, Phase 1 and U21–U25 and L3 status).

**Reason:** Clerk's Development rate limit tripped on the L3 production smoke (Dec 6): three tests got Clerk's own "too_many_requests" answer instead of our pages (58 tests on 5 workers, and every page load goes through Clerk). They passed on their own with one worker.

**What changed:**
- `src/lib/smokeWorkers.ts` (tests first, red against a missing module, then green): `smokeWorkers(url)` returns 2 for any remote host and `undefined` (Playwright's default, half the CPU cores, 5 on this 10-core Mac) for `localhost`, `127.0.0.1`, `::1`, no URL, or something that isn't a URL. A lookalike such as `localhost.evil.example` counts as remote. `playwright.config.ts` has `workers: smokeWorkers(process.env.SMOKE_URL)`; a test guards that line.
- `docs/design/PROGRESS.md`: phase checklist ticked (Phase 1, Phase 2 lanes, U21, L3, C5), the current key-moment pin rules replace the planned ones, a decision-log line for this change, and the open follow-ups. C5 is marked merged with its production smoke "not in the log yet" (the log has none for #43).
- Not touched: app code, tests' assertions, Ari, projection, prisma.

**Verified (automated):**
- New tests: `smokeWorkers` (6), red first, then green
- vitest: 1157 passing (71 files) · tsc: clean · lint: clean · build: OK
- Merged origin/main first (#43 C5 came in with no conflicts; #36 U28 is still open)
- Reviewer subagent (task text verbatim): no high. 3 mediums on PROGRESS.md wording (C5 "live" not proven → softened; "all merged and live" → qualified; #36 "still open" → checked with GitHub, it is open). Lows: the 5-worker default is machine-dependent (now stated), exact-match local hosts only (others just run slower), a config-wiring test (added).
- Smoke on preview (SMOKE_REQUIRE_ARI=1): "Running 61 tests using 2 workers" (the new setting at work); 60 passed, 1 skipped (N6); signed-in Ari's take (11.3 s); no Clerk rate-limit answers
- Merged origin/main again before merging (#36 U28 came in; prompt-log conflict kept both entries; 0 lines lost). Rerun: vitest 1219 passing (72 files), tsc, lint, build clean. Preview smoke (SMOKE_REQUIRE_ARI=1, 2 workers) on that head: 61 tests, 2 failed: the signed-in Ari check showed the backup answer (`ari-signed-in.spec.ts:35`; the backup reason is only in the Vercel log, not read), and the `/sign-in` keyboard test got Clerk's own `too_many_requests` answer even with 2 workers (the limit counts the whole minute, and other lanes use the same Clerk instance), so 2 workers help but don't remove it. Lance decided to merge anyway: both failures are outside this PR.
- Smoke on production (SMOKE_REQUIRE_ARI=1, https://reroutenav.com), merge 90ee310 (PR #44), 2 workers: 61 tests, 1 failed, 1 skipped (N6), 59 passed (counts from the run's failed-test record; my summary line was cut off by an output filter). The one failure was the signed-in Ari check showing the backup answer (`ari-signed-in.spec.ts:35`: "SMOKE_REQUIRE_ARI=1 but the backup answer showed"); reason not read (it is in the Vercel log), not rerun, by Lance's instruction. The landing, states and keyboard specs, including `/sign-in`, all passed on production this time, with no Clerk rate-limit answers.

**Verified (Lance):**
- Dec 6: merge #44 despite the two preview failures (Ari backup, Clerk rate limit); log, don't rerun.

**Known limitations:**
- Remote runs are slower (2 workers instead of up to 5).
- Hosts like `0.0.0.0`, `foo.localhost` and LAN addresses count as remote and run with 2 workers.
- The setting only reads `SMOKE_URL`; running Playwright with `--workers` on the command line still overrides it.
- The 2-worker setting lowers the Clerk Development rate-limit risk but doesn't remove it: the `/sign-in` keyboard test still hit it on the preview.

**Post-Demo-Day flake ticket (U30), added Dec 6** (the tracker isn't in this repo, so the items are kept here; earlier items on the ticket: the share-form "keeps answers after an error" flake from U27 and C5):
- `e2e/landing.spec.ts` top-bar check ("the top bar stays on one line…"): failed once under load by a fraction of a pixel (the bar's measured height against the 64 px limit, plus the shell's own header showing while the page hydrates). Make the check wait for hydration and allow a tolerance.
- `e2e/states.spec.ts` "compare with bad ids and one real program": its "removed programs" line matched 2 elements once (U28's preview run; it passed 6 of 6 alone). The shell briefly renders a page twice while it hydrates; wait for exactly one, or filter to the visible one.
- `/sign-in` keyboard test (`e2e/keyboard-motion.spec.ts`): Clerk's Development rate limit returns `too_many_requests` JSON instead of the page (L3 production run, C-smoke preview run). Make the test skip or retry with a pause when it sees that answer, and/or keep Clerk-touching tests few.
- Also seen again: the signed-in Ari check showing the backup answer (C-smoke preview and production runs); tracked with U28's follow-ups.

## U5: Ari invite for signed-out visitors (Sun Dec 6, 2026, W12)

**Prompt:** On /compare, when someone is signed out, make the invite to Ari's full take clear and inviting: one short line on what Ari adds, plus a primary "Sign in for Ari's full take" button that returns to the same comparison. Keep the signed-out quick summary as is. Design system; no changes to Ari logic, `actions.ts`, the limit, projection or prisma.

**What was built:**
- `src/lib/ariInvite.ts` (tests first, 6 red then green across the file):
  - `ARI_INVITE_LINE` = "Sign in to get Ari's take: your answers explained in plain words."
  - `ariSignInHref(returnTo)` builds `/sign-in?redirect_url=…`. Only same-site paths come back; anything else returns to `/compare` (no open redirect).
  - `showAriInvite` is true once Clerk has loaded and the visitor is signed out. It's false while a quick summary is showing, because that answer has its own sign-in link (no duplicate link on the page). The invite comes back after Clear.
- `src/components/AriSignInInvite.tsx`: the line and a primary link (`action-lg`, amber, merged with `cn` so its text is 16 px like `<Button>`), full width on phones, side by side from `sm`.
- `AskAriPanel.tsx` shows it under the AI-explainer label, before the questions. Signed-out visitors can still ask for the quick summary, unchanged.
- It reads Clerk's `useAuth` in the browser, for display only; the server action still decides who gets Ari.
- **Lance's tweak (approved Dec 6):** signed out, the invite is the only primary (amber) button. "Ask Ari" (the quick summary) uses the outline style (`askAriButtonVariant`, tests first, 2 red then green). Signed in, or before Clerk has loaded, it stays the usual primary button. Screenshots retaken.

**Tests:**
- `ariInvite.test.ts` (8): the return link, same-site only, when the invite shows, no duplicate during the quick summary, the line, the primary link, and the Ask button's style signed out versus signed in or loading.
- New `e2e/ari-invite.spec.ts` (2), for the new invite:
  - Signed out: the line and exactly one sign-in link, whose return address decodes to this comparison's own URL; the invite link is amber and "Ask Ari" is the outline style (Lance's tweak); clicking the invite opens sign-in.
  - After the quick summary there is still one sign-in link (the summary's) and the line is hidden; after Clear the invite is back.
  - My first expectation was wrong: the page passes its own URL with commas already as `%2C`, so the link has `%252C`, the same as the existing quick-summary link. The spec now decodes it and compares.
- No existing test changed. `ari-signed-in.spec.ts` already asserts no "Sign in for Ari's full take" link when signed in, which also covers the invite.

**Verified (automated):**
- vitest: 1157 tests across 71 files, all pass
- `npx tsc --noEmit`: clean · `npm run lint`: clean · `npm run build`: passes
- Smoke local (port 3001, `E2E_CLERK_USER_EMAIL=` empty for that run; signed-in Ari checked on preview): 61 passed, 2 skipped. After the button-text fix, `ari-invite` and `smoke` specs: 5 passed.
- Screenshots (signed out): `docs/design/references/u5/compare-signed-out-390.png`, `compare-signed-out-1280.png`, `ari-invite-390.png`, `ari-invite-1280.png`
- Merged origin/main (#36 U28; prompt-log conflict, all entries kept, U5 last): vitest 1219 tests across 72 files; tsc and lint clean; build OK.
  - Smoke local (signed-in Ari skipped): 60 passed, 2 skipped, 1 failed: `keyboard-motion.spec.ts` "Tab through /sign-in" timed out after 60 s waiting for Clerk's sign-in page (U5 doesn't touch it; the same slow load as the C5 run). The two `/sign-in` tests rerun alone: 2/2 passed, twice.
- Smoke on preview (SMOKE_REQUIRE_ARI=1, +smoke-c, PR #45, after merging #36 U28): **2 failed**, every other spec passed (including both ari-invite specs). STOPPED; not rerun (Lance decides).
  - The Ari gate: `ari-signed-in.spec.ts` showed "Backup answer (Ari is unavailable right now)" after 16.7 s. U5 doesn't change Ari, and the spec's own check confirms the invite doesn't show when signed in. This head includes #36 (U28), which changed Ari's guard. The reason code is in the Vercel log (not visible here).
  - "share form keeps answers after an error" (6.0 s): the button was still "Sending…", the same slow server action Lance accepted as a flake on C5 (ticketed).
- After Lance's tweak and #44 (C-smoke) merged: merged origin/main (prompt-log conflict, all entries kept, U5 last). vitest 1227 tests across 73 files; tsc and lint clean; build OK. Smoke local (signed-in Ari skipped): 61 passed, 2 skipped.
  - Smoke on preview after the merge (SMOKE_REQUIRE_ARI=1, +smoke-c, PR #45, 2 workers): passed, 62 passed, 1 skipped, including both ari-invite specs and Ari's take (8.9 s)
- Smoke on production (SMOKE_REQUIRE_ARI=1, +smoke-c, https://reroutenav.com, 2 workers), merge 70620d3 (PR #45): 61 passed, 1 skipped, **1 failed**: the signed-in Ari check showed "Backup answer (Ari is unavailable right now)" after 13.7 s. Every other spec passed, including both ari-invite specs. **Known flake** (Lance: Ari fallbacks are being fixed in U31). The Vercel reason code isn't visible here (no Vercel CLI); Lance to add it from the Vercel log: `[ari] backup answer: <reason>`. Not rerun.

**Verified (Lance):**
- Dec 6, approved with the one-primary-button tweak

**Known limitations:**
- The invite appears once Clerk has loaded in the browser, so it shows a moment after the page.

## U31: Ari gets one retry before the backup answer (Sun Dec 6, 2026, W12)

**Prompt:** If checkAriAnswer rejects an answer, ask the model once more with a short correction note naming only the rule that failed, never echoing the rejected text; the retry goes through the exact same checks; still rejected → the backup answer. One shared time budget for both tries. The daily limit still counts one ask. Log both reasons on a retry. Fact checks unchanged; don't touch compare/actions.ts beyond what the retry strictly needs.

**Decisions:**
- **Budget (Lance, Dec 6):** one 20 s budget for both tries (was 10 s for one try); a retry starts only with at least 7 s left. Timeouts and API errors go straight to the backup, no retry (the task retries on a rejected answer only).
- **Correction note** (`src/lib/ari/correctionNote.ts`): fixed text per reject reason. For too many sentences it names the field, the path's name from the server's input and the two counts ("Your effort line for Gold Coast Solar Fellowship had 2 sentences; the limit is 1."). It never quotes the rejected answer.
- **Retry request:** a fresh request with the same system prompt and facts plus a `correction` field (first asks have none), so the rejected answer is never sent back. One system-prompt line explains the field.
- **Logs:** `[ari] retry: <reason> → ok` or `[ari] retry: <reason> → backup: <reason>`; the existing `[ari] backup answer: <reason>` line stays, so a backup still logs one such line per ask. Too little time left: `[ari] backup answer: <reason>; no time to retry`. No answer text, note or correction text.
- **compare/actions.ts: no change.** It already reserves one limit row before `askAri` and relabels it once with the final source, so a retry counts as one ask. The UI is unchanged ("Asking Ari…").
- **Test changes (Lance OK):** askAri test 5 now asserts the 20 s budget (was 10 s); the signed-in smoke waits 30 s for the answer heading (was 20 s). Still requires Ari's take.

**Verified (automated):**
- New tests: `ariRetry.test.ts`, 25 (correction notes, retry flow, shared budget). Red: 20 failing, 5 guards passing (no echo, no retry after an error or timeout, the retry is still checked). Then green.
- vitest 1252 passing (74 files, after merging main #44, #45) · tsc · lint · build OK.
- Local smoke without the signed-in Ari check (empty `E2E_CLERK_USER_EMAIL`): 60 passed, 1 failed, 2 skipped. The failure was the known `landing.spec.ts` sub-pixel flake; rerun alone 3 of 3 passed.
- 10 live asks (demo trio, real model through `askAri`, no DB rows): first try passed 7 of 10; retry rescued 3 of 3 (all `too_many_sentences (tradeoff: 4 > 3)`); final backups 0 of 10. Latency: first-try passes 4.8–5.8 s (median 5.3 s); rescued asks 9.8–10.7 s.
- Fresh reviewer: no high or medium flags. Lows: (1) stale "10 s" comment in anthropicClient.ts, fixed; (2) a retry ending in the backup logs two lines (retry + backup answer), kept on purpose; (3) a skipped retry for lack of time logs only the backup line; (4) Vercel's function time limit isn't set in the repo (no `maxDuration`), confirm on the preview; (5) the new system-prompt line goes to every ask.
- Merged origin/main (#44, #45): the prompt-log split rebuilt from main's log plus the U28 production line, 0 lines lost.
- Smoke on preview (SMOKE_REQUIRE_ARI=1, PR #46): signed-in Ari's take passed (10.2 s); 61 passed, 1 failed, 1 skipped (N6). The failure was the known `landing.spec.ts` sub-pixel top-bar flake; rerun alone on the preview 3 of 3 passed.
- Smoke on production (SMOKE_REQUIRE_ARI=1, https://reroutenav.com): 62 passed, 1 skipped (N6); signed-in Ari's take (9.4 s), merge 6e19e14.

**Verified (Lance):**

**Known limitations:**
- The retry adds about 5 s to a rescued ask (about 10 s instead of 5 s).
- A rejected answer that took more than 13 s gets no retry (not enough of the 20 s left).
- Each retry is a second model call (cost), but still one ask against the daily limit.
- No `maxDuration` in the repo: the worst case (about 20 s plus DB calls) relies on the Vercel project's default function time limit.

## Wed Dec 9 (W12) — Creative Studio: logo + closing shot
Goal: lock the logo, fill the video's closing shot.
Shipped: brand kit v1 (road-R mark #3 + "eroute" lockup, favicon set); logo in video (v6); AI closing shot locked (v8).
How: Higgsfield Recraft vector for logo concepts; Soul ID trained on 13 of my photos; Soul 2.0 stills; Seedream edits (swap skyline, remove ring, soften smile, profile pose); Kling 3.0 with locked start + end frames.
What I changed and why: dropped the head-turn-away take (back of head looked off); switched to profile → camera turn in the same scene.
Verified: zoomed hands at 5 points (no ring), checked frames for drift, watched in context in v8.
Decisions locked: logo #3; closing shot = rooftop profile turn; disclosure line on end card.
Lessons: edit > regenerate; lock start/end frames for motion; check every result before review.
Open: real app recording when the app is final.
Next: Build HQ — brand kit into Lane C; finish app; then the app recording.

## b-chart-percent: "about N%" on Compare's Where it led (Thu Dec 10, 2026, W12)
Goal: show the share behind "2 of 11" on hover, tap and keyboard focus, as "2 of 11 · about 18%".
Decisions (Lance): dated exception to "no percentages" (hover/tap/focus only, never to Ari); percent above 24 reports too; honest edges "under 1%" / "over 99%".
How: tests first for `aboutPercent` (integer math, halves up); the dash carries counts, not "%" (an existing no-% test stays untouched); a small client tip with a button, tooltip and status line.
Verified: units, tsc, lint, build, full local e2e; fresh review, no HIGH; medium fixes applied with new checks.
Open: two LOW flags for Lance (aria-expanded on a tooltip; two tab stops in the Where it led box). Log: docs/logs/chart-percent.md.

## b-hallmark-fixes: top items from the hallmark audit (Fri Dec 11, 2026, W12)
Goal: fix the audit's top six (selection style, page heading, 44 px taps, violet Ari, landing pay chip, program page).
Decisions (Lance): tighten Compare spacing to keep 200 px of chart on the first screen; r3-polish's 2 px chip edge
becomes the shared ring (one selection style).
How: tests first (unit source checks + e2e at 390/1280, light/dark); shared constants for the heading and selected look.
Verified: units, tsc, lint, build, full local e2e 474/0; fresh review, no HIGH, four MEDIUMs fixed; before/after shots.
Log: docs/logs/hallmark-fixes.md.

## b-chart-read: Compare chart readable at a glance (Fri Dec 11, 2026, W12)
Goal: class dry-run feedback. Show "6 of 7 (86%)" in Where it led, a code-written takeaway under the chart, and a "How to read this" popover.
Decisions (Lance): change the four no-% checks (logged); remove the hover tip.
How: tests first (wholePercent, chartTakeaway; e2e at 390/1280, light/dark); native popover, no new dependency.
Verified: units, tsc, lint, build, full local e2e 455/0; fresh review 1 HIGH + 3 MEDIUM fixed. Log: docs/logs/chart-read.md.

## a-video-embed: "Watch the 2-minute story" below the landing hero (Sun Dec 13, 2026, W12)
Goal: click-to-play story video right below the hero; About links to it.
Decisions (Lance): poster = the share image for now; visible "Sample data — fictional programs" note; ID in one constant (placeholder "" until Lance sends the unlisted link).
How: tests first (storyEmbed.test.ts: no iframe before the click, nocookie + cc_load_policy=1 + title after, poster alt). The player moved from About to the landing (STORY_HREF /about#story → /#story, logged in storyVideo.test.ts); the old bottom card was removed.
Verified: units 2515/0, tsc, lint, build. e2e (round-3.spec.ts updated) NOT run yet: Lane B screen capture freeze.
- Dec 14: Lance sent the final unlisted video; STORY_VIDEO_ID = "Osgujl7vqyY". Tests changed (logged in each file): storyVideo test 1 (shipped ID set, was ""), landingStory unit + landing-flow/landing-story e2e scene lists (story is the second scene; its main action is the Play button), round-3.spec follows the shipped ID (the empty-ID branch no longer runs).
- Verified: units 2515/0, tsc, lint, build; local on port 3107 under ~/Projects/.smoke-lock (stopped by PID): round-3 12/12, then round-3 + landing-flow + landing-story + landing 47/47.
- PR #107 preview smoke (Dec 14, network 5/5; ~/Projects/.smoke-lock taken 00:56, deleted 01:08; SMOKE_REQUIRE_ARI=1, 2 workers): **582 passed, 5 failed, 8 skipped**, 0 network errors. Both failures are deterministic results of the video being on, not flakes (no retest): `landing-hero-art.spec.ts:120` ×4 (expects the flyers to peek in below the hero; the story spot is there now) and `u43-frame.spec.ts:65` (the sidebar list lacks "Watch the story", which Round 3 adds when an ID is set). Proposed test changes wait for Lance's OK. Not merged.
- Lance approved all five test changes (Dec 14), reason "the story video is on, so the landing and sidebar now include it": landing-hero-art (the story section peeks in below the hero, was the flyers), u43-frame ("Watch the story" between What's next and Meet the creator), plus landingStory, landing-flow, landing-story. Units 2515/0, tsc, lint.
- Targeted rerun on the #107 preview at 872c9a5 (Dec 14; network 5/5; lock 08:28:45–08:30:28 with an EXIT/INT/TERM/HUP trap; 2 workers; landing-hero-art, u43-frame, round-3, landing-flow, landing-story, landing): **66 passed, 1 failed**. The failure is my u43-frame fix: the sidebar link's text is "▶Watch the story" (the ▶ icon is part of the link text), and I wrote "Watch the story". Deterministic, so not retested. STOPPED: not merged, no prod smoke, no tag. Proposed fix: expect "▶Watch the story" in that list.
- Lance approved (Dec 14, same reason): u43-frame expects "▶Watch the story" (the ▶ is part of the link text).
- Second targeted rerun on the #107 preview at 830a107 (Dec 14; network 5/5; lock 08:43:02–08:44:37, trap; 2 workers; same six specs): **66 passed, 1 failed**. The u43-frame sidebar test now passes. New failure: `u43-frame.spec.ts:30` (1280 px, /ari: the header label sat 25.5 px from the theme switch; limit 24), untouched by this PR. It passed in the full preview smoke and in the first rerun, and had a 5/5 retest pass on Dec 12 (c-demo-lines.md). Not retested, per Lance's "any failure: stop". STOPPED: not merged, no prod smoke, no tag.
- `u43-frame.spec.ts:30` alone on the #107 preview, 5 runs 15 s apart under the lock (08:50:03–08:51:42): **5 of 5 passed**. Retest rule met (known header-gap flake, Lance Dec 10). Lance: "ship it".
- Shipped (Dec 14): PR #107 merged with a merge commit (a5407fd); prod deploy success; reroutenav.com shows "Watch the 2-minute story" and /about links to /#story. Prod smoke from a clean origin/main checkout (a-log-107, prisma generate first), network 5/5, lock 08:53:05–09:04:12 with the trap, SMOKE_REQUIRE_ARI=1, 2 workers: **587 passed, 0 failed, 8 skipped**, 0 network errors, no retests. Tag demo-safe-2026-12-14a on a5407fd.

## a-video-polish: story spot lines up with the hero; /#story lands under the bar (Mon Dec 14, 2026, W12)
Goal: (1) the "Watch the 2-minute story" heading's left edge lines up with the hero title at 1280/1440; the player stays at most 896 px, left-aligned. (2) /#story (fresh load, About, bar, sidebar) lands with the heading just under the top bar, after hydration too.
Before (prod): heading x=192 vs hero x=64 at 1280; /#story put the heading 72 px (1280) / 38 px (390) below the bar, because scroll padding aligned the section's edge, not the heading.
How: tests first (storyEmbed.test.ts 8–11 red; new e2e/story-spot.spec.ts red on prod 10/14). Story content max-w-6xl like the hero, player in a max-w-4xl wrapper; section scroll-margin-top -3rem cancels its 48 px top padding; StoryHashScroll re-aligns on mount, fonts ready, load and 1.2 s, and stops at the visitor's first wheel/touch/key/pointer (passive listeners). No existing test changed.
Verified: units 2519/0, tsc, lint, build; local on 3107 under the lock (landing*, round-3, story-spot): 88/88. Heading lands 16 px under the bar on every path. Screenshots: docs/review/video-polish/ (before = prod, after = local).
- PR #109 preview smoke (Dec 14; network 5/5; under ~/Projects/.smoke-lock with the trap; SMOKE_REQUIRE_ARI=1, 2 workers): **601 passed, 0 failed, 8 skipped**, 0 network errors, no retests. STOPPED before merge.
- Dec 14: merged origin/main into a-video-polish (#99 Copilot mic came in; no conflicts). Rerun: units 2534/0, tsc, lint, build; local landing*, round-3, story-spot under the lock: 86/86. Lance: "ship it".
- Shipped (Dec 14): PR #109 merged after merging origin/main (#99) in and rerunning checks (units 2534/0, tsc, lint, build, local 86/86); merge commit 7b6221b; prod deploy success (reroutenav.com has the -3rem scroll margin). Prod smoke from a clean origin/main checkout (a-log-109, prisma generate first), network 5/5, lock 10:52:57–11:04:47 with the trap, SMOKE_REQUIRE_ARI=1, 2 workers: **615 passed, 1 failed, 8 skipped**, 0 network errors. The failure: `sign-in.spec.ts:23` (header Sign in link not found; Clerk load). Retest rule alone on prod, 5 runs 15 s apart under the lock (waited for another lane until 11:16:58): **5 of 5 passed**.
- **No tag pushed.** Lane C merged #110 (c98fac2) at 10:56, mid-run, so production changed under the smoke; Lane C's demo-safe-2026-12-14c is already on c98fac2, which contains #109. Next free is 14d, but on 7b6221b it would point older than 14c. Waiting for Lance.
- Lance (Dec 14): no tag; covered by 14c (demo-safe-2026-12-14c on c98fac2, prod smoke 621/0/8, contains #109).

## a-radar-polish: five fixes from the Dec 14 production radar sweep (Mon Dec 14, 2026, W12)
Goal (Lance): (2) landing sections share the hero's left edge; (1) hide Clerk's "Development mode" badge (cosmetic, no key/auth change); (6) /whats-next: Flyer Drop's link says "Send a flyer", four more Live today cards; (7) /flyer-drop signed out says what it is; (8) /ari with no picks: "Showing an example. Pick your own with Choose programs."
Decisions (Lance, asked): "The two-minute story video" spelled out (the page's no-digits test stays); new cards are titles only, Ari Copilot's line "Type or talk, answers out loud." Flyer Drop's "Send a flyer" goes to /flyer-drop (the live page). AriOrb (Lane C) still says the old example line; not touched.
How: tests first (radarPolish.test.ts 1–5 red). Every landing section's content is in the max-w-6xl wrapper; inside, each keeps its old reading width (4xl, 3xl for the last call), left-aligned. Test changes (reason "radar sweep Dec 14, Lance approved"): whatsNextView.test.ts (ten live cards; Send a flyer link), r2Ari.test.ts and e2e/r2-ari.spec.ts (new example line), e2e/u45-previews.spec.ts (Flyer Drop links to Send a flyer).
Verified: units 2581/0, tsc, lint, build; local on 3107 under the lock (landing*, round-3, story-spot, whats-next, u45-previews, r2-ari, flyer-participants, flyer-drop, sign-in): 165/165. Left edges at 1280, before → after: hero 64, story 64, flyers 192 → 64, how 192 → 64, Meet Ari card 192 → 64, last call 256 → 64. Screenshots: docs/review/radar-polish/.
- PR #113 preview smoke (Dec 14; network 5/5; lock until 14:31:37 with the trap; SMOKE_REQUIRE_ARI=1, 2 workers): **648 passed, 1 failed, 10 skipped**, 0 network errors. The failure: `u39-ari-page.spec.ts:59` pinned the old "Example:" line (deterministic, not a flake). Updated it and its absence check at :81 to the new line (radar sweep Dec 14, Lance approved); local u39 13/13.
- u39-ari-page spec alone on the #113 preview at 2052c5b (under the lock): 13/13. STOPPED before merge.

## a-clerk-badge: hide Clerk's "Development mode" line on sign-in (Mon Dec 14, 2026, W12)
Note: #113 was already merged (f6743ed, on Lance's earlier "ship it") when Lance said "don't ship #113 yet"; its prod smoke was still waiting for Lane C's lock, so I stopped it (it never ran) and pushed no tag.
Probe on the #113 preview (1280 and 390): sign-in shows only at /sign-in; the header Sign in is a link to /sign-in?redirect_url=… (no popup); /sign-up is our 404; the box has no Sign up link, so no redirect to Clerk's hosted page. The badge showed on /sign-in and the header path: `<p class="cl-internal-1seetgm">Development mode</p>`, the only <p> directly inside `.cl-footerItem > div`; "Secured by Clerk" is nested deeper. `layout.unsafe_disableDevelopmentModeWarnings` (shipped in #113) does not hide it in this Clerk version.
Fix (CSS only, no key/middleware/auth change): `.cl-footerItem > div > p { display: none; }` in globals.css. Tests first: e2e/clerk-badge.spec.ts (red on the #113 preview, 4/4 failing) and radarPolish.test.ts 6. A faint orange dotted band from Clerk's dev styling remains under the footer (no text).
Verified: units 2582/0, tsc, lint, build; local under the lock (clerk-badge + sign-in specs + probe): 14/14. Before/after: docs/review/clerk-badge/.
- PR #116 preview (Dec 14, under the lock 15:25:38–15:26:21): clerk-badge + sign-in specs and the probe **14/14**; the badge element is present but hidden on /sign-in and the header Sign in path at 1280 and 390. After shots retaken from the preview. STOPPED before merge.
- Shipped #116 (Dec 14): not behind main; merged with a merge commit (c790bbb); prod deploy success (the badge CSS rule is in the live stylesheet). Prod smoke from a clean checkout of c790bbb (a-log-116, prisma generate first), network 5/5, lock 15:49:36–16:02:14 with the trap, SMOKE_REQUIRE_ARI=1, 2 workers: **649 passed, 4 failed, 10 skipped**, 0 network errors. All 4: `round-3.spec.ts:177` (390/1280 × light/dark), "Story video poster" img not found. Cause: Lane B merged #114 (b88dc7c, new poster with new alt) at 15:50, one minute into the run, so production changed under the smoke; c790bbb's round-3 spec still pins the old alt (#114 updated it). Not a #116 or #113 fault, but the run failed: **no tag** (it would have covered #113 too). Not retested (deterministic). STOPPED.
- Lance (Dec 14): no rerun; covered by 14f. Lane B ran the prod smoke on b88dc7c from a clean checkout (633 passed, 0 failed) and tagged demo-safe-2026-12-14f, which covers #113, #116 and #114.
- New rule (Lance, Dec 14): never merge while another lane's prod smoke is running; wait for its tag.

## a-ios-voice: Ari's voice on iPhone Safari (Mon Dec 14, 2026, W12)
Problem (Lance): Ari is silent on his iPhone (Safari, Zion picked); laptop Chrome works. Must work on phones before Tuesday's lock.
Causes: (1) the reply clip starts after the network, outside the tap, so iOS blocks it; the old unlock ran on pointerdown, which iOS does not count as a tap. (2) Right after the mic, iOS keeps the play-and-record route (quiet earpiece). (3) A blocked play() could end in silence with no reason shown.
Fix (voice files only; AriCopilot.tsx got one hook line): one shared audio element (src/lib/voice/sharedPlayer.ts) is unlocked with a silent clip, and speechSynthesis primed, inside the Send/Enter/chip/mic ✓ tap (click, touchend, keydown). Playback waits until recognition has fully ended plus 300 ms, and asks for the speaker route (audioSession "playback"). Any play() error goes to the browser voice; if that fails too, one caption line: "Sound is blocked on this device. Check the silent switch." Pure rules in src/lib/voice/playback.ts.
Tests first: playback.test.ts (10 units, red then green); e2e/ari-voice-ios.spec.ts (WebKit, iPhone 15 profile, stand-in voice route, no live ElevenLabs; red on prod 3/4). e2e/ari-voice.spec.ts stand-in only: its fake browser voice now ignores the silent primer and fires onstart like a real browser (no assertion changed).
Verified: units 2593/0, tsc, lint, build; local on 3107 under the lock 19:01:21–19:04:22 (iPhone, voice, voice-off, copilot, -fixes, -mic, -sheet): **96 passed, 0 failed, 2 skipped**.
- PR #119 preview smoke (Dec 14; network 5/5; under the lock until 19:19:10 with the trap; SMOKE_REQUIRE_ARI=1, 2 workers): **657 passed, 0 failed, 10 skipped**, 0 network errors, no retests. STOPPED before merge.
- Dec 14: Lance checked #119 on his iPhone: "ship both". Waited for #117 (merged e384368, tagged demo-safe-2026-12-14h). Merged origin/main in (no conflicts; AriCopilot.tsx = #117 plus the one hook line). Rerun: units 2625/0, tsc, lint, build; local voice + copilot + mic + sheet specs under the lock 20:26:37–20:29:29: **108 passed, 0 failed, 3 skipped**.
- PR #119 preview smoke at 0cb49c9 (Dec 14; network 5/5; lock 20:30:14–20:44:35 with the trap; SMOKE_REQUIRE_ARI=1, 2 workers): **669 passed, 0 failed, 11 skipped**, no retests. Merging (Lance: "ship both").
- Merged #119 as d17fcd5 (merge commit). Prod smoke from a clean checkout of d17fcd5 (prisma generate; network 5/5; lock 20:45:59–20:59:19 with the trap; SMOKE_REQUIRE_ARI=1, 2 workers): **669 passed, 0 failed, 11 skipped**, no retests. Tagged demo-safe-2026-12-14i on d17fcd5.

## a-coming-soon: Reroute Inside and Route sharing preview pages (Mon Dec 14, 2026, W12)
Goal (Lance): /whats-next/reroute-inside and /whats-next/route-sharing in the My Route preview's layout and parts (no new design); each says only its Coming next sentence (Lance's words), under a "Coming soon: a preview, not live yet" banner, with the app header's Sample data label; nothing clickable that pretends to work. Their What's next cards link "See the X preview →".
How: tests first (previews.test.ts 5 new, red; e2e/u45-previews.spec.ts 4 new, red on prod 5/9). ComingSoonPreview reuses PreviewBanner, BackToWhatsNext and PREVIEW_H1, nothing else: banner, ← What's next, title, sentence. The sentences now live once in lib/previews.ts and feed both the cards and the pages. Test changes (reason "Lance approved: coming-soon previews, Dec 14"): whatsNextView.test.ts link list; u45-previews.spec.ts What's next link test.
Verified: units 2611/0, tsc, lint, build; local on 3107 under the lock 19:38:41–19:40:14 (whats-next, u45-previews): **19/19**.
- PR #120 preview smoke (Dec 14; network 5/5; lock 19:43:36 onward with the trap; SMOKE_REQUIRE_ARI=1, 2 workers): **657 passed, 0 failed, 10 skipped**, no retests. Screenshots from the preview (390/1280, light/dark): docs/review/coming-soon/. STOPPED before merge.
- Dec 14: Lance: "ship both" (#119 first, shipped and tagged demo-safe-2026-12-14i). Waited for #108 (merged 37fdc17, tagged demo-safe-2026-12-14j). Merged origin/main in (prompt-log conflict only: kept both sides). Rerun: units 2654/0, tsc, lint, build; local whats-next + u45-previews under the lock 21:37:12–21:37:18: **19/19**.
- PR #120 preview smoke at 794e8cc (Dec 14; network 5/5; lock 21:38:02–21:52:04 with the trap; SMOKE_REQUIRE_ARI=1, 2 workers): **680 passed, 0 failed, 11 skipped**, no retests. Merging (Lance: "ship both").
- Merged #120 as 32c6b31 (merge commit). Prod smoke from a clean checkout of 32c6b31 (prisma generate; network 5/5; lock 21:53:07–22:06:21 with the trap; SMOKE_REQUIRE_ARI=1, 2 workers): **680 passed, 0 failed, 11 skipped**, no retests. Tagged demo-safe-2026-12-14k on 32c6b31.

## a-coming-soon-2: the two coming-soon pages show a sample (Tue Dec 15, 2026, W12)
Lance's review: Reroute Inside and Route sharing must show what the feature would look like, like My Route (a non-working sample), keeping the banner, back link, title, sentence, Sample data label; fictional data only.
How: tests first (previews.test.ts 8 red; e2e/u45-previews.spec.ts 8 red on prod, 390/1280 × light/dark). Reroute Inside: "My release plan" (3 steps, Lance's words), "Lessons from people already home" (2 tips, no names), "Start my plan (coming soon)". Route sharing: sample route card ("Home 9 months", "Navigator approved ✓", 3 stops named from the sample programs by id, Months 1–3/4–6/7–9), "What's shared" (Programs, Order, Months), "Never shared" (Name, Photo, Location), "Share my route (coming soon)". Buttons: OffButton `ariaOnly` (aria-disabled, no handler, reason "Not working yet"; e2e checks ≥4.5:1 and that click/Enter/Space send nothing and stay put). Test changes (reason "Lance approved: coming-soon pages show a sample, Dec 15"): the Dec 14 "only title and sentence / no buttons" unit and e2e tests on these two pages.
Verified: units 2660/0, tsc, lint, build; local whats-next + u45-previews under the lock 07:00:37–07:00:55: **23/23**.
- PR #122 preview smoke at e56b07f (Dec 15; network 5/5; lock 07:01:57–07:31:13 with the trap; SMOKE_REQUIRE_ARI=1, 2 workers): **675 passed, 9 failed, 11 skipped**. (a) The 8 new u45 coming-soon tests: my "a tap sends nothing" check counted the Vercel preview toolbar's OPTIONS / and HEAD (x-vercel-draft-status) requests, which land on a preview only (probe on the preview: the toolbar, not the page or the button). Fixed in the new test: it counts only writes (POST/PUT/PATCH/DELETE) to our site. (b) `compare-demo.spec.ts:176` (390, Ask Ari by keyboard stayed on /compare), untouched by this PR.
- Retests on the #122 preview under the lock (07:32:23–07:37:14), 5 runs 15 s apart: u45-previews (whole spec, with the fix) **5/5**; compare-demo:176 alone **5/5**. Retest rule met. Screenshots from the preview (390/1280, light/dark): docs/review/coming-soon-2/. STOPPED before merge.
- Lance checked #122: "ship it". Lock free, no other lane's Playwright run, not behind main (no rerun needed). Merged #122 as 47e36b8 (merge commit); prod deploy success (/whats-next/route-sharing serves "Never shared"). Prod smoke from a clean checkout of 47e36b8 (a-log-122, prisma generate; network 5/5; lock 15:34:07–15:46:39 with the trap; SMOKE_REQUIRE_ARI=1, 2 workers): **684 passed, 0 failed, 11 skipped**, no retests. Tagged demo-safe-2026-12-15a on 47e36b8 (tag only).

## Dec 14–15 ships (summary, Tue Dec 15, 2026)
Taken only from the logs in this file and docs/logs/ (after a-logs-dec15 brought in the a-log-*, b-log-* and c-log-* lines). "not logged" = no log in docs says it. Prod smoke = passed / failed / skipped.

| PR | Merge commit | demo-safe tag | Prod smoke |
|---|---|---|---|
| #107 a-video-embed | a5407fd | demo-safe-2026-12-14a | 587 / 0 / 8 |
| #99 c-copilot-mic | 71b78c4 | demo-safe-2026-12-14b | 602 / 0 / 8 |
| #109 a-video-polish | 7b6221b | none: covered by 14c (Lance) | 615 / 1 / 8; sign-in.spec.ts:23 alone 5/5 (prod changed mid-run: #110) |
| #110 c-frosted | c98fac2 | demo-safe-2026-12-14c | 621 / 0 / 8 |
| #103 b-ari-voice | not logged | not logged | not logged |
| #111 c-phone-fix | 0014804 | demo-safe-2026-12-14e | 649 / 0 / 10 |
| #113 a-radar-polish | f6743ed | none: covered by 14f (Lance) | not run (stopped before it started) |
| #116 a-clerk-badge | c790bbb | none: covered by 14f (Lance) | 649 / 4 / 10 (prod changed mid-run: #114) |
| #114 b-poster | b88dc7c | demo-safe-2026-12-14f | 633 / 0 / skipped not logged (from the #116 entry) |
| #118 b-demo-props | not logged | not logged | not logged |
| #117 c-phone-fix2 | e384368 | demo-safe-2026-12-14h | 665 / 0 / 11 |
| #119 a-ios-voice | d17fcd5 | demo-safe-2026-12-14i | 669 / 0 / 11 |
| #108 b-select-style | 37fdc17 | demo-safe-2026-12-14j | not logged |
| #120 a-coming-soon | 32c6b31 | demo-safe-2026-12-14k | 680 / 0 / 11 |
| #122 a-coming-soon-2 | 47e36b8 | demo-safe-2026-12-15a | 684 / 0 / 11 |
| #123 b-flyer-fill | not logged | not logged | not logged |

Gaps (for the owning lane to log): tags demo-safe-2026-12-14d (on ed00ae8, the #103 merge), 14g (on 6c71b09, the #118 merge) and 15b (on 37ed628, the #123 merge) exist on origin, but no log in docs names them; #108's prod smoke counts are not logged.

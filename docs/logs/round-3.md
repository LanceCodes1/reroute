# Round 3 (Release 6): site bundle log

Branch c-round-3 from origin/main b3b6414 (tag demo-safe-2026-12-09b), plus cherry-pick of dfc8aef (Release 4 ship log).

## Built
- Headshot public/creator/lance.jpg (800x800 JPEG, 97 KB); rounded-square slot (full width up to 280 px on phones, 240 px from md); alt "Lance Gonzalez, creator of Reroute."; no caption (Lance's answer).
- CREATOR_LINKS.portfolio = https://lance-gonzalez-portfolio.vercel.app/ (LinkedIn still empty).
- src/lib/storyVideo.ts: STORY_VIDEO_ID = "" (nothing shows). About #story section, landing card, "▶ Story" in the landing bar, "▶ Watch the story" in the sidebar. Iframe added only after Play. IDs are also checked to be letters, digits, "-" or "_" (stricter than 11 characters, so nothing odd reaches the URL).
- Strip "What Reroute isn't" in How it works; folded panel untouched.
- Reviewer: no highs. Fixed: focus moves to the video after Play. Left as written: the phone More sheet has no "Watch the story" row (spec said sidebar).

## Approved test changes (reasons)
- creator.test.ts test 1: new exact values (Portfolio URL, photo path); added 1b (photo file) and 1c (exact Portfolio button). Approved in the task.
- creator.spec.ts: expects the photo with alt text instead of LG; "links empty" became "Portfolio shows, LinkedIn doesn't". Approved in the task.
- creatorView.test.ts tests 4, 5, 6 (Lance OK'd Dec 9, asked mid-run): they used the default props, which now include the photo and Portfolio. 4 and 6 pass photo "" / empty links explicitly; 5 expects the new alt text. Same checks, nothing weakened.

## Checks so far
- tsc, lint clean; vitest 1965 passed; build clean.
- Affected specs on a normal build (2 workers): 84 passed, then round-3 12 passed after fixing my own `Node` bug in the strip-order check (test code, not app code).
- One local build with STORY_VIDEO_ID_TEST (never set on Vercel): round-3 12 passed (links, card, no YouTube/Google request before Play, nocookie src with captions after).
- First e2e attempt hit another lane's server on port 3000 (start failed with EADDRINUSE); stopped it and reran on port 3100.

## Process rule (Lance, Dec 9)
Never run a broad `pkill` like `pkill -f "playwright test"`: it killed Lane B's production smoke mid-run. I ran exactly that once in this round while stopping the mistaken port-3000 run. Only stop what I started: by my own port or a saved PID. Added to CLAUDE.md under "Lane rules".

## Ship steps
- Tag demo-safe-2026-12-09c appeared (8c66d02); merged origin/main into c-round-3, no conflicts. tsc, lint clean; vitest 2024 passed; build clean; affected specs on the merged build (2 workers): 88 passed.
- PR #86 (not merged). Preview: https://reroute-git-c-round-3-lance-codes-1.vercel.app
- Preview smoke, SMOKE_REQUIRE_ARI=1, 2 workers: 436 tests, 433 passed, 0 failed, 3 skipped (2 opt-in Flyer Drop live tests, navigator CRUD, which are skipped by design). Nothing needed a retest. The story video is off on the preview (empty ID), so the empty-ID test is the one that ran there.

## Fold removed (Lance approved, Dec 9)
Removed the folded "What Reroute is, and isn't" panel from the landing page; the always-visible "What Reroute isn't" strip replaces it. "No rankings. No pressure. You decide." and the "Why we built Reroute" button stay. Tests first (2 red, then green). Approved test changes, reason: they pinned the fold, and the fold is gone. Same strength: they now check the strip's three lines are visible and that no <details> exists.
- landingRoad.test.ts "keeps the 'No rankings' line, the is/isn't fold…": now expects no <details> and the strip's <ul>.
- landingView.test.ts "folds the is / isn't…": now "has no fold; the isn't strip lists its three lines".
- landing.spec.ts: the is/isn't test now expects 0 <details>, no "What Reroute is, and isn't" text, and the three strip lines visible (no click needed).
- round-3.spec.ts (my own): order check is now line → strip → "Why we built Reroute"; 0 <details>.
The old "Reroute is" list (three lines) is gone with the panel; the strip carries the "isn't" side only, as asked.
- After the fold removal: main already merged (09c is still the latest tag). tsc, lint clean; vitest 2024 passed; build clean; affected specs (2 workers) 101 passed. Preview smoke, SMOKE_REQUIRE_ARI=1, 2 workers: 436 tests, 433 passed, 0 failed, 3 skipped (by design). No retests needed.

## Design fixes (Lance approved, Dec 9) — hold on the ship, then these two
1. **Landing strip → 3 cards.** Small label "What Reroute isn't", then a grid (stacked on phones, 3 columns from md) under "No rankings. No pressure. You decide.". Cards use the road-stop cards' surface, border, radius and shadow; icon in a soft neutral circle (bg-muted, no amber or green); title (h3) and one line. Hover and keyboard focus lift 2 px with the soft glow (new `.rise-card` in globals.css; named so the existing "lift is only on links/buttons" test does not match it); Reduce Motion: glow only, no movement. The cards take keyboard focus (tabindex 0) because the brief asks for a focus lift; they are not links.
2. **Meet the creator header, centered.** Photo: Creative Studio's "Headshot Tech Office 3 - portrait.jpg" (2000x2500). None of the four Tech Office portraits matched 2B exactly: 3 is the closest (straight on, centered, office behind, warm lamp at the edge; no code screens in view); 1 is off-center, 2 and 4 are angled. Cropped to 1900x2375 (hair top about 5% from the top, face centered, shoulders and upper chest), resized to 800x1000 JPEG, 133 KB. Frame 4:5, 280 px wide (up to 280 on phones), object-position 50% 0%, 20 px corners. Name, title, then the Portfolio pill (text and border in the heading color, 10% tint inside) centered under it. No caption. Story text stays left-aligned.
- Approved test changes, reasons: creator.test.ts 1b (now 800x1000, 4:5, under 200 KB; was ~800 square); round-3.spec.ts strip and creator checks (layout and size checks for the new design). Same strength or stronger (adds hover/focus lift, Reduce Motion, neutral circle, same-look-as-road-card, AA via the contrast helper).
- One more test edit, flagged: landingView.test.ts "has no fold; the isn't strip…" (written in this round for the plain-list strip) now reads each card's title and line. creatorView tests needed no change.
- Merged origin/main (tag demo-safe-2026-12-09d, Ari fix). tsc, lint clean; vitest 2034 passed; build clean; affected specs (2 workers) 117 passed.
- Preview smoke after the design fixes (SMOKE_REQUIRE_ARI=1, 2 workers): 436 tests, 433 passed, 0 failed, 3 skipped (by design). No retests needed.

## Cards made static (Lance, Dec 9)
The three "What Reroute isn't" cards are not links, so they no longer lift, glow or take focus (landing rule: only clickable things lift). Removed tabindex, the hover/focus lift and glow (and the `.rise-card` CSS); kept the card style, icon circle and text. Reason for the test change: Lance's HQ asked for lift by mistake. Tests first (landingView unit test red, then green): landingView.test.ts and round-3.spec.ts now assert the cards have no tabindex, no lift or glow class, no transform or shadow change on hover, and Tab never lands on a card. Same strength, different rule.

## Ship (Lance, Dec 9): cards made static; merged; production smoke FAILED; no tag
- Static-cards fix: tests first, then code. tsc, lint clean; vitest 2034 passed; build clean; affected specs (2 workers) 101 passed; origin/main already merged (tag 09d the latest). Preview smoke, SMOKE_REQUIRE_ARI=1, 2 workers: 436 tests, 433 passed, 0 failed, 3 skipped (by design).
- Merged PR #86 with a merge commit: b45cf14. Production (reroutenav.com) served the Round 3 build (the new "It shows where programs led" cards were live).
- Production smoke (https://reroutenav.com, SMOKE_REQUIRE_ARI=1, 2 workers): 436 tests, **34 failed**, 399 passed, 3 skipped. Retest of only the failing spec files once: the same **34 failed again**, 81 passed (not flaky).
- Failing specs: brand-kit-lockup (11; the logo's route text renders in Atkinson, expected Poppins; no hover glow), r3-polish (12; teal-green third path, quick-summary button, Ask another AI), theme (4; dark midnight, card hover lift), landing-flow (1), landing-road (2) and landing-story (2) (scroll/anchor checks), r2-bugs (1; card lift), u48-ari-clear (1; sign-in glow).
- Pattern: all are checks of earlier releases' styling (brand-kit font and glow, R3-polish colors, hover glow). They passed on the PR #86 preview (same code) and in the production smoke after Release 4. The failures look like production serving the right HTML but older or missing CSS/font assets (e.g. Poppins wordmark font absent, `--shadow-lift` glow absent). Not yet diagnosed: I did not compare production's CSS to the preview's (the preview is protected; no secret read).
- Per the rule: no tag (demo-safe-2026-12-09e NOT created), no rollback. STOPPED.

## Production smoke, second run (Dec 10): PASSED, tagged
- Cause of the earlier 34 failures: stale Vercel build cache (production served the new HTML with old CSS/font assets). Fix: Lance redeployed production without build cache; HQ verified the live CSS.
- Production smoke (https://reroutenav.com, SMOKE_REQUIRE_ARI=1, 2 workers, run once): 436 tests, 433 passed, 0 failed, 3 skipped (2 opt-in Flyer Drop live, navigator CRUD; by design) (7.2 min). No retests needed.
- Tagged b45cf14 (merge of PR #86) as demo-safe-2026-12-09e; only the tag was pushed.

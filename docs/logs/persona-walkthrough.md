# Persona walkthrough scorecard (started Thu Dec 11)

**Plan approved by Lance (Dec 11).** Read-only, so it doesn't collide with Lanes B or C. Branch `a-persona` from `a-log-91` (origin/main 762dee3 plus the unpushed PR #91 ship log).
- **Lance's answers:**
  - Persona 2 signs in with the E2E navigator test account, with every write blocked.
  - "Start a flyer" means reaching the photo panel; no photo is ever uploaded.
  - The model is claude-sonnet-5-5 (`PERSONA_MODEL` overrides it).
  - Lighthouse is a dev dependency (`npm install -D lighthouse`, 13.8).

## What was built
- **Core (`src/lib/persona/`, pure, tests first, seen failing because the module was missing):**
  - `guard.ts`: the read-only rules
    - write words are blocked everywhere (Send, Approve, Reject, Delete, Submit, Save, Add program, Un-retire, Retire, Sign out), except the "Send a flyer" and "Send its flyer" links, which only navigate
    - Ari asks, "Take or choose a photo" and sample flyer tiles are blocked unless they're links
    - on the Ari page, every button is blocked
    - on sign-in pages, only links work
    - no file inputs, no links that leave the site
    - no typing into ask, question, email, password or code fields
  - `action.ts`: parses the model's answer (a known action, a target on this page, text capped at 100 characters, at most 5 confusing words).
  - `finished.ts`: finished is decided by code:
    - P1: `/compare` with 2+ ids and outcome lines on screen
    - P2: an outcome line seen, then "Take or choose a photo" on screen
    - P3: the grader finds all three ideas in the judge's sentence
    - The score is clamped: finished gets 3–5, not finished gets 1–2.
  - `loop.ts`: one action per step; refused or broken steps are logged and count toward the 25-step cap; the judge's 3-minute budget is enforced.
  - `scorecard.ts`: writes the markdown; program ids and emails are scrubbed.
  - 49 tests, including a scripted Claude stand-in driving the loop end to end.
- **Spec (`e2e/persona/walkthrough.spec.ts`), opt-in only:**
  - `playwright.config.ts` ignores `e2e/persona` unless `PERSONA=1`. The normal smoke still lists 482 tests.
  - The second lock: `page.route` aborts every non-GET request to the site under test. Each persona first proves it with a POST probe that must come back aborted.
  - `PERSONA_STAND_IN=1` runs a scripted stand-in with no API calls.
- **Brain (`e2e/persona/brain.ts`):** Sonnet 5.5 with JSON-schema answers, plus the judge's one-sentence summary, a strict grader, and the 1–5 rubric score.
- **Lighthouse (`e2e/persona/lighthouse.mts`):**
  - `/`, `/navigator` and `/compare`, mobile and desktop, signed out, using Playwright's Chromium
  - Run it before the spec; the spec puts the scores into the scorecard.
- Raw output (transcripts, Lighthouse JSON) goes to `e2e/persona/.out/`, which is git-ignored. Only `docs/review/persona-scorecard.md` is meant to be committed, after the production run.

## Local dry run only (my own `next start -p 3107`, stopped by PID; nothing against production)
- **Stand-in, all 3 personas: 3 of 3 passed.**
  - P1 compared 2 programs in 5 steps.
  - P2 signed in, opened a program and reached the photo panel on `/flyer-drop` in 4 steps.
  - The network lock blocked the probe POST every time; 0 other writes were attempted.
- **Real Claude, P3 (judge) only, against localhost: works.**
  - The judge said "done" after 1 step on the home page. Its sentence: "compare paid learn-and-earn programs by what they pay and where past participants ended up".
  - It never mentioned people coming home, so code scored it not finished, 2 of 5.
  - Confusing words: "learn-and-earn", "stipend", "navigator".
- **Lighthouse on localhost (dev Clerk keys):**
  - Performance 86–100, Accessibility 100, Best Practices 77, SEO 100.
  - BP 77 is likely the dev-keys console warning; production will show the real number.
- The dry-run scorecard was deleted, not committed.

## Checks
tsc and lint clean, 2,218 unit tests pass, build clean, and the normal smoke list is unchanged (482).

## Waiting for Lance
No run against https://reroutenav.com until Lance OKs it. The command:
```
SMOKE_URL=https://reroutenav.com npx tsx e2e/persona/lighthouse.mts
PERSONA=1 SMOKE_URL=https://reroutenav.com npx playwright test e2e/persona --workers=1
```
Estimate: about 75 Sonnet calls plus 5 summary, grade and score calls, 10–15 minutes; Lighthouse takes about 2 minutes.

## Production run (Lance's OK, Dec 11)
- Checked first: no other smoke, server or Lighthouse process on this Mac (`ps`, read only). Production answered 200.
- **Lighthouse, production (signed out):** Performance 80–100 (/compare mobile 80, /navigator mobile 91, / mobile 98, desktop 99–100), Accessibility 100, Best Practices 77, SEO 100, on all 6 runs.
- **BP 77 cause** (one read-only Lighthouse run on /): production uses Clerk's development instance (an `accounts.dev` host), so the `third-party-cookies` and `inspector-issues` audits fail. My guess in the dry run (local dev keys) was wrong.
- **Walkthrough (`--workers=1`), 3 of 3 ran in 44 s; 0 non-GET requests attempted:**
  - P1 (phone): finished, 4 / 5, 7 steps.
  - P2 (navigator): finished, 3 / 5, 10 steps.
  - P3 (judge): not finished, 2 / 5, 1 step. Its sentence didn't mention people coming home (the strict rule kept; reported as a finding).
- The scorecard is committed with a Findings section added by hand.

## PR #95 preview smoke (Dec 12): not clean, network unstable, not retested
- I merged origin/main into a-persona with no conflicts. Checks: tsc and lint clean, 2,481 unit tests pass (2 skipped), build clean. The normal smoke list is unchanged at 565 tests (568 with PERSONA=1). I pushed 634ba7f, and the preview's Vercel check passed. I waited for `demo-safe-2026-12-12d` (b52ea9e, Lane C's #97) before starting.
- **Run 1: void, the internet dropped.** Lock taken 14:30, deleted 17:26. 363 passed, 199 failed, 3 skipped, in 2.9 h. Of the failures, 156 were `ERR_INTERNET_DISCONNECTED`, plus `ERR_NETWORK_CHANGED`, connection resets and page-load timeouts.
- **Run 2: the one allowed rerun.** Production answered 200 five times in a row first. Lock taken 18:10, deleted 21:33. 457 passed, **105 failed**, 3 skipped, in 3.4 h. Most failures were again network errors: 38 `ERR_NETWORK_CHANGED` and 42 page-load timeouts. The network was not stable during the run.
- Run 1 had one failure that wasn't a network error: `ari-copilot.spec.ts:70` found 2 spark buttons (strict mode). Run 2 shows no such error, but the same tests failed on timeouts there, so this is unresolved. Note: the spark comes from #93 (Lane C), not from this PR.
- **Not retested** (105 tests × 5 runs on an unstable network would hold the lock for hours). Not clean, not merged. Waiting for Lance.

## PR #95 preview smoke rerun (Dec 13, Lance's network steady): clean
- I pushed the Dec 12 log (4ffb6ae) first and waited for Vercel's preview of that commit to succeed. Production answered 200 five times in a row.
- **Full preview smoke** at 4ffb6ae, `SMOKE_REQUIRE_ARI=1`, 2 workers, under `~/Projects/.smoke-lock` (taken 13:23, deleted 13:34): **561 passed, 1 failed, 3 skipped**, with 0 network-drop errors.
- The 1 failure was `u51-polish.spec.ts:191` (768 px, sidebar open): a page load timed out (`ERR_TIMED_OUT` on /programs). **Retest rule:** I waited for Lane B's prod smoke to release the lock, then took it again (13:46 to 13:47) and ran the test alone 5 times, 15 s apart: **5/5 passed**. It counts as a pass, so the result is **562/0/3**.
- The double-spark error from the Dec 12 void run (`ari-copilot.spec.ts:70`) did not come back: the ari-copilot specs all passed.
- Clean. Not merged; waiting for "ship it".

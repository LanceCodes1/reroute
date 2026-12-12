# c-demo-lines (Dec 12): Lance's final Demo Day lines in the live exam

Tests only; no app or prompt changes. Run once with COPILOT_LIVE=1 (real Haiku 5.5).
- Exam: 32 phrases (25 + 7 real-talk variants). Bar: one miss at most per 25 (31/32). Result: 31/32, slowest #1 at 1087 ms, none over 3 s.
- Miss: #26 "Yo Ari, what's up? I just landed home and I need money ASAP. Show me some programs that pay right away." -> no action, replied with the Browse explanation.
- Demo script (6 lines), round 1: line 2 failed, "I just came home and I need money fast. Show me programs that pay right away." -> no action (the fixed Browse explanation). Lines 1, 3, 4, 5, 6 passed in round 1. Rounds 2-5 did not run (the test stops at the first failing round).
- Why: Ari Copilot is only given program NAMES. Pay and first-pay timing are facts the code owns and are kept out of the model's prompt ("Never state pay, hours, counts or outcomes"), and pick_programs is described as for when the person asks to pick, tick or select. With no pay data to choose from, the model falls back to explaining the page. The test's "pays from Month 1" check (seed: a job, or a paid program with first pay within 30 days) never even got a pick to check.
- Not changed to force a pass. Stopped for Lance.

## Fix: "pays early" (Lance's decision, Dec 12) and the second live run
- Added `paysEarly(program)` (`src/lib/paysEarly.ts`): a JOB, or a PAID_PROGRAM with firstPayAfterDays <= 30; false for null/unknown values, TRAINING, and anything not active. Edge tests written first (red, then green): null, 30, 31, JOB, TRAINING, retired. The live test's month-1 check reuses it.
- The copilot's program list now tags names "(pays early)" (`toCopilotProgram`, used by the route and the live test). The model gets a yes/no flag only, never days, amounts or dates. One new prompt rule (need money fast / right away / ASAP -> pick_programs with up to three tagged programs, else explain_page; the tag is not part of the name). checkReply unchanged.
- Official live run (once, real Haiku 5.5): exam 32/32, slowest #21 at 1511 ms, none over 3 s (#26 now passes). Demo script round 1: lines 1-5 passed, including line 2 ("Here are a few programs tagged as paying early..." with picks). LINE 6 FAILED: "I saw a flyer for a program that's not on here. Help me add it." -> no action; Ari explained: "Browse lists the sample programs in Reroute, and I can't add new ones from here. If you have a flyer, Send a flyer lets you photograph it so the app can take a look." Rounds 2-5 did not run.
- Likely why: the model chose explain_page (it read "help me add it" as a question about this page) instead of open_flyer_drop. The same phrase family passed before (exam #7 and #31 in this run; demo #6 in the previous run), so it is run-to-run variation, not the new rule, but one run cannot prove which. Nothing changed to force a pass. Stopped for Lance; no build/push/PR/smoke yet.

## Line 6 fix and the third live run (Dec 12)
- Added exactly one prompt rule: "A flyer, or a program that isn't listed ("help me add it", "get it listed", "send it in"), means open_flyer_drop." Test first (red), then green. No other rule changed.
- Official live run (once): exam 32/32, slowest #1 at 1122 ms, none over 3 s. Demo script: 5 of 5 rounds passed (30 lines), slowest 956 ms.
- tsc, lint clean; unit tests 2438 passed (2 live skipped); build clean.

## Vercel back (Dec 12)
The first preview build failed with "Account is blocked." (prod served 402). Vercel is back on Pro; this log commit re-triggers the preview build for PR #97.

## Preview smoke on PR #97 (Dec 12) — rerun: first run void, lane collision
- First run (head after the log retrigger): void. It collided with Lane A's smoke; 7 failures, 5 of them Clerk "Too Many Requests", the rest load timeouts. Retest script stopped (my PID, plus the one Playwright run it had started).
- New rule: ~/Projects/.smoke-lock ("C" for this lane, created only if absent, removed when the run ends).
- Rerun under the lock (SMOKE_REQUIRE_ARI=1, 2 workers): 561 tests, 557 passed, 1 failed, 3 skipped. The failure: `u43-frame.spec.ts:19` ("1280 px: every app page: one label, in the header…"), the same old test family as u43-frame:92 (Lance's Dec 12 note: old timing race, before #93, Copilot not involved). Retest alone under the lock: 4 of 5 passed, 1 of 5 failed, so the normal retest rule (5 of 5) is NOT met. Everything else passed, including all Copilot tests.
- Not merged. Left for Lance to check the preview and decide.

## Preview smoke on PR #97, after #98 (Dec 12)
Waited for demo-safe-2026-12-12b (Lane B's #98, the u43-frame fix). Pushed the earlier log, merged origin/main (f767422; tsc clean, 2438 unit tests passed), preview rebuilt.
Preview smoke (SMOKE_REQUIRE_ARI=1, 2 workers, under ~/Projects/.smoke-lock, run once): 561 tests, 556 passed, 2 failed, 3 skipped. The 2 failures: `r2-compare.spec.ts:85` and `u43-frame.spec.ts:30`. Each alone, 5 runs 15 s apart under the lock: 5 of 5 passed (both). Retest rule met. Not merged.

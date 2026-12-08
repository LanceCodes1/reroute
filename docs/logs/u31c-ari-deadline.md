# U31c: one deadline for Ask Ari (Mon Dec 7, 2026, W12)

**Why:** Around 4:35 PM PT on Dec 7, after #48 merged (24f80bb), the production smoke's signed-in Ask Ari test stayed on "Asking Ari…" for over 30 s, with no Ari's take and no backup. **The cause is unproven.** There are no production logs (the Vercel CLI isn't installed), and 5 production runs right after all passed (22.8 / 9.9 / 14.3 / 9.2 / 9.0 s, Ari's take each time). The diagnosis found that Ari's 20 s cutoff was solid, but nothing else in `askAriAction` had a time limit: Clerk `auth()`, `loadComparison`, the reserve and count queries, and the relabel write the answer waited for after Ari. #48 changed only tests.

**Prompt:** Lance approved the fix as U31c on `u31b-max-duration`, to ship with PR #49. Merge origin/main (#48) first. Tests first, red then green. Don't change Ari's fact checks, prompt, daily limits or DB config, or existing tests.
1. One 24 s deadline for all of `askAriAction`: after it, the backup if the comparison has loaded, otherwise LOAD_FAILED. Ari gets the smaller of 20 s or the time left, and the retry check uses that budget. No Ari call after the deadline, even if a stalled DB or Clerk call finishes later; a running one is aborted. Log only a reason code naming the stalled step.
2. The final relabel runs in `after()`. On a deadline, the reserved ask still counts.
3. Browser: a thrown action, or one still running at 28 s, ends the spinner with "Ari is taking too long. Your comparison is still here. Try asking again." in the panel. The page is never replaced. The note and taps stay. A late result never overwrites newer state. Check whether Next queues a second ask.
4. Keep `maxDuration = 30`.

**What was built:**
- `src/lib/ari/actionDeadline.ts`: `ACTION_DEADLINE_MS = 24_000`, `ActionDeadline(step)`, and `beforeDeadline(work, deadlineAt, step)`, which races a step against the deadline.
- `src/app/compare/actions.ts`:
  - Each await is wrapped: load, auth, reserve, count.
  - On a deadline: LOAD_FAILED during load (log `[ari] action_deadline:load`). Otherwise the backup (log `[ari] backup answer: action_deadline:<step>`).
  - Past the deadline the code never resumes, so a stalled step that finishes later can't start Ari.
  - Ari gets `min(20 s, time left)`. If no time is left, no call starts.
  - Every write that runs after the answer is decided uses `after()`: the final relabel, the over-limit un-charge, and the un-charge when the limit check fails.
  - On a deadline the reserved row is relabelled `backup`, so it still counts. It is never un-charged.
  - `after()` throws outside a request scope (unit tests), so `afterAnswer` falls back to running the write without awaiting it. That keeps the existing `askAriLimit` tests unchanged.
- `src/lib/ari/askAri.ts`: an optional `budgetMs` (default 20 s) for the timer and the retry check. Checks, prompt and reasons are unchanged. A hung Ari still logs `timeout`.
- `src/lib/ari/askWithTimeout.ts` (browser): the action's result, or the too-long message if the action throws or runs past 28 s. A late result is dropped.
- `src/components/AskAriPanel.tsx`: plain state and `onSubmit` instead of `useActionState` and a form action.
  - Found while testing: Next runs a Server Action inside a transition that a hung request keeps open. A `useActionState` result therefore can't show until Vercel ends the request: the button was still "Asking Ari…" at 35 s.
  - A counter makes sure only the newest ask can update the panel.
  - `method="post"` keeps the note out of the URL if someone submits before the page is interactive.
- `src/app/compare/page.tsx`: `maxDuration = 30` (U31b) unchanged.

**Found on the way (in production before this change):**
- A 504 from the action replaced the page with "We couldn't load this comparison." The new e2e test saw it against reroutenav.com.
- After a normal ask, React's automatic form reset unchecked the tapped radio, though the panel's state kept it. The next ask reads the page, so it probably sent "Not sure". The new normal-path e2e test failed on reroutenav.com for this reason. Without a form action there is no reset.

**Next queues a second ask behind a hung one (proven in a real browser):** while the first ask's request was held, a second click sent no request for 5 s. Its request went out at 34.3 s, right after the first was released at 33.9 s. Server Actions go through Next's sequential router queue (`sequential-call-server.js` → `app-router-instance.js`); only a navigation jumps the queue. In production, Vercel ends a hung request at 30 s, so a second ask after the 28 s message waits at most about 2 s, then has its own 24 s deadline. That fits in the new ask's 28 s window. If a request hangs in the network instead, the second ask shows the message again at 28 s. Not changed here: Next's `experimental.concurrentRouterQueue` would be a config change.

**Tests (red, then green):**
- `src/app/compare/__tests__/askAriDeadline.test.ts` (12), fake timers:
  - a normal answer is unchanged
  - load, auth, reserve and count hang in turn: an answer at exactly 24 s, not at 23.999 s
  - auth and reserve finishing later start no Ari call
  - the reserved ask is never un-charged
  - a hung count is relabelled backup in `after()`
  - Ari hangs after 10 s of slow loading: 14 s budget, backup at 24 s, call aborted
  - Ari hangs with fast loading: backup at 20 s
  - a step finishing at 23.999 s still settles by 24 s
  - a hung relabel doesn't delay the answer
  - the over-limit un-charge runs in `after()`
  - logs contain no note, ids or error text
  - Red: 10 failed; the normal answer and Ari's 20 s cutoff already passed, as they should.
- `src/lib/__tests__/ariBudget.test.ts` (3): 5 s budget backup at 5 s with abort; 14 s budget → no retry at 8 s; 20 s → retry. Red: 2 failed (the 20 s case already passed).
- `src/lib/__tests__/askWithTimeout.test.ts` (5): 28 s limit and wording; normal pass-through with no timer left; hang ends at 28 s, not 27.999 s; a throw gives the message at once; a late answer never replaces it. Red: module missing.
- `e2e/ari-deadline.spec.ts` (3), with the action's POST intercepted in the browser:
  - a hung ask: message after more than 27 s, the page, note and tap kept, and a late real answer doesn't replace it
  - a 504: message in the panel, not the error page
  - a normal ask: the quick summary, with the note and tap kept
  - Red against reroutenav.com: all 3 failed (spinner, error page, unchecked radio). Green locally.
- Existing tests: none changed. All 8 `askAriLimit` tests pass on the new code.

**Verified (automated):**
- vitest: 1297 tests across 81 files, all pass
- `npx tsc --noEmit`: clean · `npm run lint`: clean · `npm run build`: passes, `/compare` ◐ with `maxDuration: 30`
- Smoke local (`npm start`, port 3000): 68 passed, 1 skipped (navigator CRUD, `E2E_NAVIGATOR` not set)
- Smoke on preview (SMOKE_REQUIRE_ARI=1, PR #49, 4c52015): **68 passed, 1 skipped, 0 failed** (1.3 min). The skip is navigator CRUD (`E2E_NAVIGATOR` not set). Ari's take took 10.6 s. The 3 `ari-deadline` specs passed, the hung one in 36.4 s.
- `ari-signed-in.spec.ts` on preview, 5 runs one at a time (5:10–5:11 PM PT): **5/5 passed, Ari's take every time.** Times: 11.3, 8.8, 9.4, 8.2, 14.3 s.
- Smoke on production (SMOKE_REQUIRE_ARI=1, merge 5696abe, after the Vercel deploy succeeded): **68 passed, 1 skipped, 0 failed** (1.2 min). The skip is navigator CRUD (`E2E_NAVIGATOR` not set). Ari's take took 13.6 s. The 3 `ari-deadline` specs passed on reroutenav.com (the hung one in 36.5 s); all 3 had failed there before this change. Tagged `demo-safe-2026-12-07` on 5696abe; only the tag was pushed.

**Fresh reviewer (no high flags):**
- Medium: Next queues a second ask behind a hung one. It is measured and reported above; the panel comment now says so too (it had said "the newest ask owns the panel"). The behavior itself isn't changed (a config change; Lance decides).
- Medium: no U31c log in the reviewed commit. This file is that log.
- Low, fixed: two quick submits before a re-render could both start an ask. The guard is now a ref, not render state.
- Low, not changed (Lance decides):
  - A submit before the page is interactive now reloads the page and loses the note and taps. Before, React replayed it after hydration. With `method="post"` the note isn't in the URL.
  - A stalled Clerk call gives the backup (per the task wording) even to a signed-out visitor, with no model call.
  - A reserve that stalls and later finishes leaves its row labelled `ari`. It still counts.
  - With only a few ms left, an Ari call can still start and is aborted almost at once. A minimum time to start (for example 2 s) would be a design choice.

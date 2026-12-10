# Ari reliability (Wed Dec 9, 2026)

**Prompt (Lance):** branch `b-ari-reliability` from origin/main (`11f0032`). Tests first, PR only, no merge, no database, no real Claude calls, never log answer text. Two production backups on Dec 9 were Ari's own checks rejecting drafts:
- 17:04 `too_many_sentences (tradeoff: 5 > 3)`
- 17:14 `misplaced_amount`

## 1. too_many_sentences (tradeoff: 5 > 3): why the long draft wasn't kept

- **Not an off-by-one.** 5 sentences with a limit of 3 is 2 over, and `safeLongDraft` keeps it (test 1). 6 is 3 over and is not kept.
- **Not a timing problem either.** The `[ari] backup answer:` line carries the reason from the **last** check. "tradeoff: 5 > 3" can therefore describe the **retry** draft, and today only the **first** draft can be kept. Two causes fit the log line, and both are reproduced:
  - **(a) A bug in our code (fixed):** the first draft fails some other check, and the retry is only too long (at most 2 over, clean on every other check). Before the fix that went to the backup (test 2 was red). Lance's Dec 7 rule keeps "a draft whose only problem is length", and the retry is such a draft.
    - **Fix:** if the first draft can't be kept and the retry fails, a retry that passes `safeLongDraft` is shown, logged as `[ari] retry: <first> → kept_long_draft: retry <reason>`.
    - Same 2-over slack, and every other check in full. A kept first draft still wins.
  - **(b) Correct behavior, but a misleading log (fixed):** a draft that is 2 over and also has another problem (for example an amount on the wrong path) is not "only length", so the backup is right.
    - The strict check stops at the length, so the log said only `too_many_sentences (tradeoff: 5 > 3)` (test 3 was red).
    - **Fix (log only):** a too-long draft's reason now also names any other check it fails, for example `too_many_sentences (tradeoff: 5 > 3; also misplaced_amount)`.
    - New `otherProblem()` runs the same checks with any length allowed; it is used only for the log.
- No limit was loosened. The strict check, the 3-sentence tradeoff limit and the 2-over slack are unchanged. "3 over → backup" is still pinned (test 4).
- Which of (a) and (b) happened at 17:04 can't be told from that one line. The new log line will say next time.

## 2. misplaced_amount: what it catches (not changed)

In plain words: **Ari put a pay figure, or a "when pay starts" phrase, on the wrong program.** Two kinds:
- **A dollar amount on the wrong path.**
  - In a program's own line, only that program's amounts may appear.
  - In a shared sentence (summary, tradeoff, a question that names a program), an amount must belong to a program that sentence names, or to the summary row.
  - Example (test 6): CashOut Crew's line says "CashOut Crew pays $25/hr while you train." But $25/hr is Gold Coast Solar Fellowship's pay; CashOut Crew's is $22–$28/hr.
- **A pay-timing phrase that doesn't fit the path it describes**, such as "$0", "pays from Month 1" or "no $0 months".
  - Example (test 7): the tradeoff says "Big Rig Academy pays from Month 1, so there is no wait." But Big Rig Academy has 2 months at $0 and first pays in Month 3.
- **No prompt change proposed:**
  - The prompt already has the matching rule: "Keep each dollar amount with its own path: a sentence with a dollar amount names only the path that amount belongs to", plus the "pays from Month 1" rules.
  - The reason code alone doesn't say which kind fired at 17:14, or in which field.
  - A possible next step, for Lance's OK: add the field and the kind to that log line (for example `misplaced_amount (tradeoff: amount)`), never the text, like the sentence counts. Not done here.

## Tests and checks

- New `src/lib/__tests__/ariReliability.test.ts` (7 tests, stand-in for Claude, no real calls). It reproduced (a) and (b) red first; both are green after the fix.
- tsc and lint clean; Vitest **2,024 passed**; build OK.
- Ari-related specs, run locally (ari-deadline, ari-invite, ari-outcomes, ari-rules, compare-layout, form-edges, r2-ari, smoke, u39, u44, u48), 2 workers: **61 passed, 0 failed**. `ari-signed-in` was not run, because it makes a real Claude call.

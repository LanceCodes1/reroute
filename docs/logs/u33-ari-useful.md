# U33: make Ari useful (Mon Dec 7, 2026, W12) — STOPPED: the eval goal was missed after 3 rounds

**Prompt (Lance):**
1. Code owns the count: every Ask Ari answer (Ari, backup, quick) shows each program's "X of Y got a job within 90 days", from the server's numbers, keeping the hidden-below-3 rule and its wording.
2. Prompt (approved): the summary and trade-off connect to the taps or note and use the visible counts; shorter, plainer sentences; never choose or say "fits"; never guess, ask instead. No looser checks, limits or timeouts, and no change to the answer schema.
3. Lance's addition mid-task: pass each program's requirementTags, rules, format and whatYouDo to Ari as read-only facts, keep the checks just as strict, and aim for 0 backups.

Regrade the 6 situations with a fresh reviewer (baseline 5, 6, 3, 6, 8, 4). Goal: average 7+, no backups, none choosing, at most 2 retries, at most 3 rounds. Stop if it's missed.

**Result:** after 3 rounds, the average was 5.8, with 0 backups and 1 retry, and one answer chose for the person. **Stopped before push and PR, as instructed.** See `docs/evals/ari-6-situations.md`.

**What was built (on `u33-ari-useful`, local only):**
- `src/lib/ari/outcomeLines.ts`: `outcomeLine` and `outcomeLines`, with the cards' wording "X of Y got a job within 90 days of leaving", or "Not enough reports yet" when hidden.
- `askAriAction`: every answer carries `outcomes` (Ari, backup, quick, and the deadline backup). `AskAriPanel` shows "Where it led: …" under each program.
- `src/lib/ari/programDetails.ts`: `toProgramDetails`, with digit-free labels for the requirement tags and the format. `loadComparison` returns `details`; `toAriInput` takes them (optional, so the details field is null when they're absent).
- `buildUserMessage`: each program gets `whereItLed`, `requirements`, `format`, `whatYouDo` and `rules`. An empty one says "not listed".
- The prompt:
  - connect to the person
  - the counts word for word, written "At X, …"
  - never choose or say "fits"
  - details are facts, but their numbers are never copied
  - "not listed" means unknown, so ask
  - no field names
  - short sentences; the trade-off usually 2 sentences
  - a dollar amount's sentence names only its own path
  - The answer format and the sentence limits are unchanged.
- Fact checks: not changed. `allowedNumbers` is the same with or without details (tested), so "10 pm" from a rule is still rejected.

**Wording note:** the cards say "got a job within 90 days **of leaving**", so the panel uses that, not the shorter phrase in the task.

**Tests (red, then green):**
- `outcomeLines.test.ts` (2)
- `ariPromptU33.test.ts` (11; 3 added and red before round 3)
- `askAriOutcomes.test.ts` (3)
- `programDetails.test.ts` (11)
- `askAriDetails.test.ts` (1)
- `e2e/ari-outcomes.spec.ts`: red on reroutenav.com (0 lines), green locally after fixing its own selector. The first version also matched the label span.
- No existing test changed.

**Verified (automated, after merging origin/main #51):**
- vitest: 1328 tests across 87 files, all pass · `tsc`: clean · lint: clean · build: passes
- Smoke local (signed-in Ari off, so no AriAsk rows): 85 passed, 2 skipped, 1 failed. The failure was `ari-outcomes` (the selector bug). Rerun alone after the fix: passed.
- Not done (stopped): the fresh code reviewer, the push, the PR, and the preview smoke.

## Part 2 (Dec 7): change who writes what — STOPPED again (an answer chose for the person)
**Prompt (Lance):**
- Ari no longer writes stops or effort. Code fills them from the backup's lines before the check, and the panel folds them under "See the numbers".
- longView becomes 1–2 sentences on what the program means for this person, with no pay recap.
- The trade-off gives each path it names a real upside and cost, and never leans.
- Backup and quick answers keep their words.
- Existing tests may change only where they require Ari to write stops or effort.
- Grade with one blind grader (the original 6 and the new 6, shuffled). Run an Opus round only if the average is under 7. At most 12 asks. Push only at 7+ with 0 backups and no choosing.

**Built:**
- `src/lib/ari/serverLines.ts`: `withServerLines(raw, input)`.
  - It fills each known path's `stops` and `effort` with `fallbackAnswer(input)`'s lines and replaces anything Ari wrote there.
  - Text that isn't an answer, and unknown ids, are left for the check to reject.
- `askAri`: each reply goes through `withServerLines` before `checkAriAnswer`, so the check still covers every field. The check itself is unchanged.
- `ARI_ANSWER_SCHEMA`: a path is now `{id, longView}` only.
- The prompt:
  - the longView rule (about this person, no pay recap, "what kind of person should look closer … and what to ask" when there are no answers)
  - the trade-off upside-and-cost rule
  - the "where people stopped" rule now applies only if Ari mentions it
  - The phrase `"longView": at most 2 sentences` is kept, so U28's test is unchanged.
- `AskAriPanel`: each program shows "Where it led", Ari's line, then a closed "See the numbers" fold with the stops and effort.

**Existing tests changed (Lance OK: they required Ari to write stops or effort):**
- `askAri.test.ts` test 1 and `ariRetry.test.ts` test 5 compared Ari's whole answer, including the stops and effort it wrote. They now expect the server's lines in those two fields.
- `ariSentences.test.ts` test 8 sent a 2-sentence effort line through askAri. That line is now replaced by code, so the overrun moved to Ari's longView (3 > 2). The log format it checks is unchanged.
- `ariPromptU33.test.ts` (this branch's own U33 test) listed `"stops": 1 sentence` in the format. It now checks that line is absent.
- No fact-check, hidden-outcome or choosing test changed.

**New tests (red, then green):**
- `ariServerLines.test.ts` (12): filling, replacing, non-answers left alone, an unknown id, askAri with server lines, a hidden path's stops, a hidden count in longView still rejected, the schema, and the prompt rules.
- `e2e/ari-outcomes.spec.ts`: "See the numbers" × 3, closed at first, opens to the stops and effort. Red on reroutenav.com (0 folds).

**Verified:** vitest 1338 tests, all pass · `tsc` clean · lint clean on the panel. Not run, because I stopped: the full local suite after part 2, build, smoke, the fresh code reviewer, push, PR, preview smoke.

**Eval:** see `docs/evals/ari-6-situations.md`: before 4.7 → after 8.3; 0 backups; 3 retries; max 9.2 s; one answer chose (case 3, "fits"). Stopped without pushing.

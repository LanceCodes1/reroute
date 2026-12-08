# U33c: code owns program rules (Mon Dec 7, 2026, W12) — missed, not shipped

**Why:** U33b (PR #56, dropped, unmerged) tried prompt lines to stop Ari misreading CashOut Crew's rule. Its new prompt had more backups than main. U33c instead removes rules from Ari's input and has code show them.

**Step 1 (read-only, U33b's saved A/B):** main's prompt mentioned CashOut's shift rule in 10 of 10 answers on the smoke trio and misread it in 0.

**What was built (branch `u33c-code-owns-rules`, local only):**
- `src/lib/ari/prompt.ts`: `rules` removed from Ari's message. Prompt words that named the field were removed: `"rules"` in the input list and the program-details line, and "a rule," in the longView line. No new instructions.
- `src/lib/ari/ruleLines.ts`: each program's rule, word for word; no rule, no entry.
- `src/app/compare/actions.ts`: every reply (Ari, backup, quick) carries `rules`. `src/components/AskAriPanel.tsx`: "Program rule: …" under each program.
- Checker and data unchanged.

**Tests (red, then green):** `ruleLines.test.ts` (5), `askAriRules.test.ts` (3), `e2e/ari-rules.spec.ts` (1; red on reroutenav.com, green locally). 1403 tests pass; tsc clean.
**Existing tests changed (approved: only those that required "rules" in Ari's message):** `src/lib/__tests__/programDetails.test.ts`:
- "the message gives Ari requirements, format, whatYouDo and rules…": dropped "rules" from the title and the two `rules:` expectations.
- "no details given at all…": dropped `rules: NOT_LISTED_DETAIL`.
- "the prompt tells Ari to connect details…": the regex now expects `"requirements", "format" and "whatYouDo"`.

**Live A/B** (smoke trio CashOut, Gold Coast, Big Rig; taps "this month", "20 to 30"; askAri directly, alternating; main = main's full prompt and message):

| | Ari | Backup | Retries | Retry reasons |
|---|---|---|---|---|
| main | 10 | 0 | 3 | too_many_sentences ×3 (all → ok) |
| new | 9 | 1 | 6 | too_many_sentences ×4 → ok; says_fits → ok; says_fits → backup: unknown_pair |

- **Missed:** retries 6 > main's 3 + 1. Backups 1 (within the limit of 1). Per Lance: stop, keep what's live, no more tries. The demo-trio and curfew runs were not done.
- **The rejected "fits" drafts** weren't picking. They were questions like "ask how that fits your hours" and "ask whether its 40 hrs/week fits your hours". The fits check (U33) rejects them.

## Resumed after U34 (Dec 7, 2026): missed again, not shipped
- Merged origin/main (U34, 458fa1f) with no conflicts. 1423 tests pass; tsc clean. Same plan; the existing test changes are the 3 listed above (programDetails.test.ts).
- Live, askAri directly, new version (drafts and answers in the scratchpad):

| Set | Runs | Backups | Retries | Reasons | Seconds |
|---|---|---|---|---|---|
| Smoke trio + taps | 10 | 0 | 2 | too_many_sentences (longView 3 > 2; tradeoff 4 > 3) → ok | 3.8–9.2 |
| Demo trio | 10 | 0 | 1 | bad_shape (questions: 0 < 2) → ok | 3.6–7.8 |
| Curfew | 3 | 1 | 1 | says_fits → backup: too_many_sentences (paths[0].longView: 3 > 2) | 3.9–8.5 |

- Totals: 1 backup in 23 (within the limit), 0 on the demo trio, 4 retries (within the limit of 5), no picking.
- Rules: Ari wrote no program rule. No invented or misread rules. The only "rule" words were "rule out" for background checks and one question: "does a record affect the driver's license or lifting rules?" (smoke 2, which reads its requirements as "rules").
- Shifts: every demo answer names Night Aide's "nights and weekends" or "overnight shifts". Curfew 1 and 2 flag the overnight work ("That runs straight into the night work you can't do").
- **Missed:** curfew 3 fell back. The backup template doesn't mention overnight shifts, only the name "Overnight Resident Aide", so not all 3 curfew answers flag them. Stopped per Lance; we keep what's live.
- The rejected curfew 3 draft said "fits" about Peer Support's classes: "ask how that fits your curfew". It was a question, not a pick.
- The U34 bad_shape code caught a real case: Ari wrote 0 questions (demo 6), and the specific retry note recovered it.

## Round 3: longView limit 3 (Dec 7, 2026, Lance approved): passed
- Tests first: `ariLongView.test.ts` (5). Red: 2 failed (a 3-sentence longView passes; 4 is rejected with "4 > 3"), then green. The checker's longView limit is 2 → 3. The prompt still says "Aim for one sentence; two at most" and `"longView": at most 2 sentences`. "fits" and every other check are unchanged; no data changed.
- **Existing tests changed (approved: only those pinning the longView limit):**
  - `ariSentences.test.ts` test 5: "paths[2].longView: 3 > 2" → 4 sentences, "4 > 3". Test 8: the backup-log longView now has 4 sentences, and the log says "4 > 3".
  - `ariU34.test.ts` "other limits are unchanged": the longView case uses FOUR; title says longView 3.
  - `checkAriAnswer.test.ts` test 32: the longView case has 4 sentences; title says ≤3.
  - `ariRetry.test.ts` test 2: the long view note is now "4 sentences; the limit is 3".
  - `ariU28.test.ts` test 3: the longView case uses FOUR; title says longView 3.
- vitest 1428 (100 files) · tsc · lint · build clean.

**Live** (askAri directly, this branch; drafts and answers in the scratchpad):

| Set | Runs | Backups | Retries | Reasons | Seconds |
|---|---|---|---|---|---|
| Smoke trio + taps | 10 | 0 | 2 | says_fits → ok ×2 | 3.8–9.3 |
| Demo trio | 10 | 0 | 0 | – | 3.4–4.4 |
| Curfew | 5 | 0 | 0 | – | 3.7–4.1 |

- **Passed:** 0 backups in 25, 2 retries, no picking.
- Rules: Ari wrote no program rule (it doesn't receive them), so none was invented or misread. The only "rule" word: smoke 5 asks Gold Coast "what does the license rule require?", meaning its driver's-license requirement.
- Shifts: demo answers name Night Aide's "overnight shifts". All 5 curfew answers flag it, e.g. "Overnight Resident Aide lists nights and weekends, and you said you can't work nights", and ask about daytime shifts.
- Both says_fits drafts were questions ("ask how that fits your 20 to 30 hours", "Ask whether it fits part-time hours"), not picks.

**Fresh reviewer: no high, no medium.** Rule text has no other route to Ari. Only the longView limit moved. The rule renders as a text node (no XSS), and older state without `rules` is handled. Lows:
- Fixed: the longView type comment still said ≤2.
- Not changed:
  - A 4+ sentence longView's retry note says "the limit is 3", while the prompt says two at most.
  - Ari may ask about something the rule line above already answers (UX overlap).
  - The action tests barely tell the three answer types apart (`rules` is computed before the branch). The e2e checks only the quick summary's rendering.
  - The "no rule text reaches Ari" test covers only the demo trio's rules.
  - The e2e depends on a signed-out run and the seed rule text in the database.

**PR #58** opened. Tag `demo-safe-2026-12-07g` appeared on origin at 9:56 PM PT (Lane B #55). origin/main (e52f37b) was merged in with no conflicts; reran checks: vitest 1435 (101 files) · tsc · lint · build clean. Pushed as cc58598.
**Preview smoke** (SMOKE_REQUIRE_ARI=1, cc58598, after Vercel succeeded): **98 passed, 1 skipped, 1 failed** (1.6 min). Not rerun; stopped per Lance.
- Failed: `e2e/ari-signed-in.spec.ts` (smoke trio, taps "this month" and "20 to 30") showed "Backup answer (Ari is unavailable right now)" after 19.6 s, instead of Ari's take.
- The skip is navigator CRUD (`E2E_NAVIGATOR` not set).
- The backup reason is unknown here (no Vercel log access from this session). The preview's log line `[ari] backup answer: …` would name it; U34's codes now make it specific.
- Not done: the 1280 px screenshot (the task said to stop on a smoke failure).

## Round 4: keep a safe long draft (Dec 7, 2026, Lance approved)
**Why:** Vercel showed the preview smoke's cause: "retry: too_many_sentences (tradeoff: 4 > 3) → backup: says_fits".
- **The rule:** a draft whose only problem is length, at most 2 sentences over in any field, is kept. Ari still retries once. If the retry passes, it is shown. If the retry fails for any reason (a check, a timeout, an error), the kept draft is shown as Ari's take.
- My choice: also when there's no time left to retry.
- **How it works:**
  - `safeLongDraft(raw, input)` in `checkAriAnswer.ts`. The strict check must fail with too_many_sentences, which means bad JSON, shape, ids, empty text and hidden outcome already passed. Then the full check runs again with only the sentence limits raised by 2, so numbers, pairs, misplaced amounts, banned words and "fits" all run in full.
  - The default `checkAriAnswer` is unchanged.
  - Logs: `[ari] retry: <reason> → kept_long_draft: <retry reason>` and `[ari] kept_long_draft: <reason>; no time to retry`. No answer text.
- **Tests:** `ariKeptDraft.test.ts` (17). Red: 12 failed (the function was missing), then green. 1452 pass.
- **Existing test changed (Lance OK, asked first):** `ariSentences.test.ts` test 8 now uses a 6-sentence longView (6 > 3), so it still reaches the backup and checks the same log format. 4 > 3 is now a kept draft.

**Live** (askAri directly; drafts in the scratchpad):

| Set | Runs | Backups | Retries | Reasons | Seconds |
|---|---|---|---|---|---|
| Smoke trio + taps | 15 | 0 | 2 | says_fits → ok ×2 | 4.0–9.3 |
| Demo trio | 5 | 0 | 0 | – | 3.7–4.5 |
| Curfew | 3 | 0 | 1 | says_fits → ok | 3.9–8.6 |

- **Passed:** 0 backups, no picking, no misread rules. Ari wrote no program rules; the only "rule" words were "rule out" (background checks) and Gold Coast's "license and diploma rules" (its requirements). All 3 curfew answers flag the overnight work.
- No live run needed a kept draft (every retry recovered); the tests cover that path. All 3 "fits" drafts were questions ("ask how that fits your curfew").

**Tag `demo-safe-2026-12-07h`** was already on origin. Merged origin/main (acde24c, #59) with no conflicts; vitest 1457 (103 files) · tsc · lint · build clean.
**Fresh reviewer: no high, no medium.** It confirmed nothing but length can be kept, the kept draft is the server-filled one, and the timer is cleared on every return. Lows, not changed:
- A kept draft is stored as source `ari`.
- The two kept-draft log lines use different formats.
- `safeLongDraft` re-runs the strict check.
- The exported `sentenceSlack` parameter could be misused by a later caller.
- The "too long AND X" tests assert `null`, not which check caught the draft.
- No test pins that hidden_outcome, empty_text, ids and shape run before length.
- The retry-throws test covers only a TypeError, and no test uses a small budget.
**Preview smoke** (SMOKE_REQUIRE_ARI=1, PR #58, 89fafd3, after Vercel succeeded): **109 passed, 1 skipped, 0 failed** (1.7 min). Ari's take took 9.2 s. The skip is navigator CRUD (`E2E_NAVIGATOR` not set).
**Screenshot** (1280 px, signed in, demo trio on the preview): "Ari's take" with the three "Program rule:" lines word for word under each program, below "Where it led". Saved in the session scratchpad as `ari-program-rules-1280.png` (not committed).

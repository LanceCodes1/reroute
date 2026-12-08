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

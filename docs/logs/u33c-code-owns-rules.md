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

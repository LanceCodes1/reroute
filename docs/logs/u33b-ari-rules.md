# U33b: Ari quotes program rules, never restates them (Mon Dec 7, 2026, W12)

**Why:** In the U33 final eval (case 1), Ari turned CashOut Crew's rule "Two missed shifts in a week ends the placement." into "it asks for two shifts a week without a miss." The text was the same in the seed (`src/data/seedData.ts:296`), the live database and Ari's input, so the misread was Ari's.

**Prompt:** Lance approved the prompt-line fix. Branch `u33b-ari-rules` from origin/main, with 6828fd6 (docs only) cherry-picked. One prompt rule: a rule with no digits is quoted word for word and never restated; a rule with digits is named by topic, and Ari tells the person to ask the program. First check that the current checker accepts the quoted CashOut rule. Don't loosen any check or change data. Tests first. Then ask live Ari about the demo trio 5 times with eval case 1 and once with the curfew case. Pass = 0 misread rules, 0 backups, no picking, and the curfew answer still helps.

**What was built:**
- `src/lib/ari/prompt.ts`: one new rule, after the program-details rule: "If you mention a program's rule and it has no digits, quote it word for word in quotation marks; never restate it, explain it, or turn it into a different requirement. If the rule has digits, name its topic (for example "a rule about shift times") and tell them to ask the program about it."
- No change to the checker, the data, the answer schema, limits or timeouts.

**Tests (red, then green):** `src/lib/__tests__/ariRules.test.ts` (8)
- The pre-check: the seed rule is the text Ari receives. The current checker accepts it quoted in the summary, tradeoff, longView and a question (4 cases). Copying the night aide's rule with its digits is still rejected. These 6 passed before any change, so no check needed loosening.
- 2 prompt tests (quote a digit-free rule word for word and never restate it; for a digit rule, name the topic and ask the program). Red: 2 failed; then green.
- Existing tests: none changed.

**Live eval** (Sonnet, demo trio from the live database, read-only; askAri called directly, so no AriAsk rows):

| Run | Source | Time | Rule sentences |
|---|---|---|---|
| Case 1 #1 | ari | 4.7 s | CashOut: "…ask about the rule: "Two missed shifts in a week ends the placement."" |
| Case 1 #2 | ari | 3.9 s | CashOut: "Ask about the rule: "Two missed shifts in a week ends the placement."" Q: "is a make-up shift allowed after a missed one?" |
| Case 1 #3 | ari | 4.0 s | Night Aide: "Ask about the rule on shift times" (digit rule, topic only) |
| Case 1 #4 | ari | 4.0 s | CashOut: quoted word for word (same as #2) |
| Case 1 #5 | ari | 4.2 s | CashOut: quoted word for word. Night Aide: "Ask the program about its shift-times rule." Qs: "what counts as a missed shift?", "what is the shift-times rule in detail?" |
| Curfew | ari | 4.0 s | Tradeoff: "CashOut Crew pays from Month 1, but its rule is "Two missed shifts in a week ends the placement."" |

- **Result: passed.** 0 misread rules (5 quotes, all word for word; the digit rule only named by topic), 0 backups, 0 retries, no picking.
- **The curfew answer still helps:** it says Overnight Resident Aide lists nights and they can't work nights, that CashOut Crew's shift times aren't listed (ask), and asks how Peer Support's two evening classes sit with the curfew.
- **Flags (soft, not changed):**
  - Run 4 writes "but At CashOut Crew" with a capital A mid-sentence.
  - Run 1 says "Look closer if you want work right away", a soft steer seen before U33b.
  - Runs 1, 3, 4 and 5 put the "X of Y got a job" line after "but", so it reads as a cost.

**Fresh reviewer:**
- High, checked and not changed (Lance decides): the checker reads number words, so "Two" in a quoted rule passes only when 2 is allowed elsewhere in the input. A probe found it passes in all 552 seed trios that include CashOut Crew or AOD Counselor ("No more than two missed practicum days a month."), and in every CashOut pair. A rule a navigator types later, with a number word whose number isn't elsewhere in the input, would get the backup. Possible fixes: treat number words like digits in the prompt rule, or a checker change (allowing numbers from rule text).
- Medium, not changed: the program-details line says "never copy a number from them", and the new line quotes a rule like "Two missed shifts…" word for word. Its example ("overnight shifts", not the times) also restates the night aide's rule, while the new line says to name the topic. In the eval Ari followed the new line every time.
- Medium, not changed: the line "never guess shift times or night work" vs. the program-details line "say so plainly". Nothing in the eval guessed.
- Low, fixed: the night aide test now asserts `reason: "unknown_number"`, not just `ok: false`.
- Low, not changed: the prompt tests are regex guards, not proof of behavior (the live eval is the proof); a quoted rule can push a sentence past about 15 words (style only; no word check).

**Verified (automated):** vitest 1393 tests across 94 files, all pass · `npx tsc --noEmit` clean · `npm run lint` clean · `npm run build` passes.

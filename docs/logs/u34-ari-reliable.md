# U34: Ari reliability (Mon Dec 7, 2026, W12) — missed, not shipped

**Evidence:** Vercel log, 8:53 PM: "retry: too_many_sentences (summary: 3 > 2) → backup: bad_shape".

**What was built (branch `u34-ari-reliable`, local only, main's prompt unchanged):**
- `checkAriAnswer.ts`: summary limit 2 → 3 (the prompt still asks for 2). No fact, number, hidden-outcome, "fits" or choosing check changed.
- `shapeProblem(raw)`: names why a parsed reply isn't an answer, as a field and counts only (never answer text or key names): `not_object`, `missing: …`, `extra keys: N`, `type: summary|tradeoff|paths|questions`, `paths[i]: missing …|extra keys N|type …|not_object`, `questions: N < 2|N > 3`. Logged as `bad_shape (…)`.
- The retry note for bad_shape now says what was wrong: "Your last reply had N questions; write 2 or 3", the program-ids note for an unmatched path, otherwise the old general note.
- `anthropicClient.ts`: a cut-off or refused reply logs `error:stop_max_tokens` / `error:stop_refusal`, and a missing text block `error:no_text` (was `error:Error`).

**Where bad_shape can come from (proved from the code; not reproduced):** the reply uses a JSON schema with `additionalProperties: false` and the required fields, so missing or extra fields and wrong types can't reach the check. max_tokens and refusals throw in the client (a backup with no retry), never bad_shape. Extra text around the JSON would be invalid_json. Two causes remain:
- The schema doesn't limit the question count; the check needs 2–3.
- A path id the server can't match never gets its stops and effort lines (`withServerLines`), so it fails as bad_shape, not program_ids.
- The retry's request uses the same schema, with only a "correction" line added. Nothing in the code makes bad_shape likelier on the retry. 10 saved U33c drafts all had 3 questions and the right ids. In this run, 0 of 30 drafts were bad_shape.

**Tests (red, then green):** `ariU34.test.ts` (18), `ariClientStop.test.ts` (3). 1415 tests pass; tsc clean.
**Existing tests changed (approved: only those pinning the summary limit):**
- `checkAriAnswer.test.ts` test 14: 3 → 4 sentences.
- `ariSentences.test.ts` test 3: 3 → 4 sentences. Test 5 and test 7: "summary: 3 > 2" → "summary: 4 > 3".
- `ariRetry.test.ts` test 2: the summary note is now "4 sentences; the limit is 3".
- `ariU28.test.ts` test 3: the summary uses FOUR; title says summary 3.

**Live (askAri directly, new version; drafts in the scratchpad):**

| | Runs | Backups | Retries | Retry reasons | Seconds |
|---|---|---|---|---|---|
| Smoke trio + taps | 15 | 0 | 5 | too_many_sentences: tradeoff 4 > 3 ×1, longView 3 > 2 ×3; says_fits ×1 (all → ok) | 3.8–10.6 |
| Demo trio | 10 | 0 | 0 | – | 3.9–5.3 |

- **Missed:** 5 retries, and the limit is 4. Backups 0 of 25, no picking words, no bad_shape. Stopped per Lance.
- The says_fits draft was a question, not a pick: "ask how that fits your hours".

**Lance's decision (Dec 7, 2026):** accepted U34's 5 retries: 0 of 25 fell back, the demo trio had 0 retries, and all 5 recovered. U34 goes ahead to review, PR and smoke.

**Ship prep:** origin/main hadn't moved (6cc5176), so the merge was a no-op. vitest 1415 (97 files) · tsc · lint · build clean.
**Fresh reviewer: no high, no medium.** It traced `shapeProblem` against `isAnswerShape` branch by branch and found they match. No answer text or model-written key names reach the logs or the retry note. The timeout and abort path is unchanged. Lows, not changed:
- A 4-sentence summary's retry note says "the limit is 3", while the prompt asks for 2.
- Any `paths[i]: missing …` gets the program-ids note, even a known id missing its longView (unlikely under the schema).
- The unknown-id test doesn't run `withServerLines`, so it proves the code, not the cause.
- Untested branches: `paths[i]: not_object`, `paths[i]: extra keys N`, several missing keys, and a question count behind a bad path.
- The no-text test doesn't assert the backup, and nothing asserts that a stop reason never retries (the code is correct).
- A null `stop_reason` would log `stop_null` (an API value, safe).
- `sentenceOverrun`'s header comment now sits above `shapeProblem`.

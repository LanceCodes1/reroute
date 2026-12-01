# C3–C5: Ask Ari (decisions locked by Lance)

Code owns the facts; Ari owns the words. The server rebuilds the comparison from the ids (it never trusts numbers from the browser), and Ari sees only that computed comparison plus an optional "your situation" note (max 300 characters, never stored or logged).

## Ari's input: toAriInput(comparison): src/lib/ari/ariInput.ts
Per program, in comparison order: id, name, pay (formatPay string), hidden, outcome `{ jobCount, knownCount, latestExit: "Mon YYYY" }` or null when hidden, verification counts or null, duration, area. Plus `programCount`.

Allowed numbers: every number in the input (pay amounts, X, Y, verification counts, numbers in duration/area, exit year), plus the constant 90 ("within 90 days") and the program count (2 or 3).

## Ari's output
JSON only: `{ summary: string (max 2 sentences), programs: [{ id, takeaway: string (1 sentence) }] (one per program, same order), questions: string[] (2–3) }`. Ari never recommends, ranks, or picks.

## checkAriAnswer(raw, comparison) → { ok: true, answer } | { ok: false, reason }: src/lib/ari/checkAriAnswer.ts
The rules run in this order; the first failure gives the reason:
1. `invalid_json`: not parseable JSON.
2. `bad_shape`: wrong types, missing or extra keys (top level or in a program item), or questions not 2–3.
3. `program_ids`: ids missing, extra, or out of order.
4. `empty_text`: any blank summary, takeaway, or question. `too_many_sentences`: summary over 2 sentences or takeaway over 1. Sentences end at `.`, `!`, or `?` followed by a space or the end ("$22.50" doesn't count as a sentence break).
5. `unknown_number`: any number not in the allowed set. Digits are read with commas stripped ("$6,000" → 6000). Number words zero–twenty count too ("nine of ten"), except "one" and the program count as a word ("two programs pay hourly" passes when 2 are compared).
6. `banned_word` (case-insensitive, whole words): best, recommend*, should choose, score*, rank*, percent, `%`.
7. `hidden_outcome`: an "N of M" phrase in a hidden program's takeaway, or in a summary sentence that names a hidden program.

### Cases (src/lib/__tests__/checkAriAnswer.test.ts)
1. Valid trio answer → ok, answer unchanged
2. "not json" → invalid_json
3. Missing questions → bad_shape
4. Extra top-level key → bad_shape
5. Extra key in a program item → bad_shape
6. 1 or 4 questions → bad_shape
7. Ids out of order → program_ids
8. Missing id / extra id → program_ids
9. Whitespace-only takeaway → empty_text
10. 3-sentence summary → too_many_sentences; "$22.50" is not a break
11. 2-sentence takeaway → too_many_sentences
12. "9 of 10" → unknown_number
13. "$6,000" and "within 90 days" pass; "$7,000" → unknown_number
14. "nine of ten" → unknown_number; "two programs pay hourly" (2 compared) → ok; "one is unpaid" → ok
15. "best", "RECOMMEND", "80%", "should choose", "percent" → banned_word
16. Hidden program's takeaway "8 of 10 got jobs" → hidden_outcome
17. Summary sentence naming the hidden program with "8 of 10" → hidden_outcome; the same numbers about Gold Coast → ok

## fallbackAnswer(comparison): src/lib/ari/fallbackAnswer.ts
Templates only, no AI. Passes checkAriAnswer.
- Summary: "This is a plain readout of the numbers above for {A}, {B}, and {C}. Ari is unavailable right now, so nothing here is a pick." (two names → "{A} and {B}")
- Shown: "{name}: {pay}; {X} of {Y} got a job within 90 days of leaving."
- Hidden: "{name}: {pay}; Not enough reports yet." (same wording as the compare screen)
- (A "{name} pays {pay}" template was dropped: it reads "Big Rig Academy pays No cash — …".)
- Questions: "What does a typical week look like, and when does the first payment arrive?" · "What help do you give with finding a job after the program ends?" · "Are there any requirements or costs to get in?"

## askAri(comparison, note, client): src/lib/ari/askAri.ts
`client: AriClient | null` (injected). Returns `{ source: "ari" | "backup", answer }`.
- No client (no API key) → backup, no call.
- The note is trimmed and cut to 300 characters before it's sent; it's never logged.
- 10 s timeout (also aborts the request). A throw, timeout, or failed check → backup = fallbackAnswer(comparison).
- Real client: @anthropic-ai/sdk, model from env ARI_MODEL (default `claude-sonnet-5-5`), max_tokens 1000, effort low, structured JSON output, no SDK retries.

## Ask Ari panel on /compare
- Server action: ids + note → parseCompareIds → DB (active only) → matchSelection → comparePrograms → askAri.
- Under the comparison: "Your situation (optional)" textarea (300 max), amber "Ask Ari" button (primary), loading state, answer panel titled "Ari's take" or "Backup answer (Ari is unavailable right now)". Fixed line: "Ari explains the numbers above. It doesn't pick for you."
- Theme tokens, mobile first, no motion. Nothing else on /compare changes.

## Known limitations
- No rate limit or abuse protection on Ask Ari yet; every click is one model call (no caching).
- The note can attempt prompt injection; the checker guards facts and banned words, not tone.
- Number words above twenty aren't caught; the checker can't judge whether a takeaway is fair, only that its numbers are real and it doesn't pick.
- No streaming: the user waits up to 10 s before the backup appears.

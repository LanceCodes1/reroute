# Ari: 6 situations on the demo trio (CashOut Crew, Overnight Resident Aide, Peer Support Specialist Scholarship)

Each criterion is scored 0–2: uses the situation · adds something the cards don't say · trade-off without choosing · useful questions · plain words. Total /10.

| # | Situation | Before (Dec 7, pre-U33) | After (U33 round 3) |
|---|---|---|---|
| 1 | No taps, no note | 5 | 6 |
| 2 | Needs money this month; can't go without pay | 6 | 7 |
| 3 | Money can wait; could go unpaid | 3 | 4 |
| 4 | 20–30 h a week; bus, no license | 6 | 6 |
| 5 | Curfew, no nights | 8 | 7 |
| 6 | Two short programs, ended with nothing | 4 | 5 |
| | **Average** | **5.3** | **5.8** |

- **Before:** graded by Claude (the working session) after reading the answers.
- **After:** graded by a fresh reviewer who saw only the facts, the answers and the rubric. Different graders, so the comparison is rough.
- **Goal:** average 7+, 0 backups, none choosing for the person, at most 2 retries. **Missed:** the average was 5.8, and case 3 chose for the person ("…6 months at $0, which is the kind of stretch you said you could handle", followed only by Peer Support's strengths).

## Rounds (18 asks; database reads only, no AriAsk rows)
| Round | Change | Backups | Retries | Graded |
|---|---|---|---|---|
| 1 | Prompt rules, plus the visible outcome text in Ari's input | 0 | 2 (misplaced_amount, too_many_sentences 5>3) | no |
| 2 | Plus program details (requirements, format, what you do, rules) | 0 | 3 (too_many_sentences 7>3 and 4>3, misplaced_amount) | no |
| 3 | Trade-off aims at 2 sentences; a dollar amount's sentence names only its own path; counts written "At X, …" | 0 | 1 (misplaced_amount) | 5.8 |

Times in round 3: 4.2–9.7 s. All 18 asks returned Ari's take.

## What the reviewer found (round 3)
- **Still weak:** the three per-path lines (long view, stops, effort) repeat the cards in every answer, in fragments like "1 of 7 had no job yet, Month 3" and "rated Heavy". No answer earned a 2 for plain words.
- **One-sided trade-offs:**
  - Case 3 lists only Peer Support's strengths.
  - Case 1 leaves out the Aide's Year 1 total.
- **Details Ari had but didn't use where they mattered:**
  - "paid every Friday from week one" (case 2)
  - "hybrid" for the bus case (case 4)
  - the overnight shift times. It couldn't quote them, because numbers that appear only in rules aren't allowed facts.
- **Case 6:** the trade-off repeats the three outcome lines the app already shows, instead of linking the note to CashOut being another short program.
- **An assumption:** case 3 says "while training", which the tap didn't say.
- **A data issue:** Peer Support's outcome is "7 of 8", but its stops are out of 9.

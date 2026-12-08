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

## U33 part 2 (Dec 7): Ari writes only the summary, the per-path "what this means for you" line, the trade-off and the questions; code fills stops and effort
One fresh grader scored the original 6 answers and the new 6 together, shuffled and unlabeled, on the same 0–2 scale. The no-taps case leaves out "uses the situation" and is scaled to 10.

| # | Situation | Before (original answers) | After (part 2, round 1, current model) | Time | Retry |
|---|---|---|---|---|---|
| 1 | No taps, no note | 5.0 | 8.8 | 5.2 s | – |
| 2 | Money this month | 6 | 9 | 3.7 s | – |
| 3 | Money can wait | 3 | 5 | 8.5 s | longView 3>2 → ok |
| 4 | 20–30 h, bus | 5 | 9 | 9.2 s | longView 3>2 → ok |
| 5 | Curfew | 5 | 9 | 8.2 s | longView 3>2 → ok |
| 6 | Two short programs | 4 | 9 | 4.0 s | – |
| | **Average** | **4.7** | **8.3** | max 9.2 s | 3 |

- Results: 0 backups; no ask over 15 s.
- **Goal missed: an answer chose for the person.** Case 3's per-path line says: "Peer Support Specialist Scholarship has 6 months at $0, which fits what you said about going a few months without pay." No round 2 was run: Lance's rule calls for an Opus round only when the average is under 7.
- Other grader flags on the new answers:
  - Trade-offs lean by structure: Peer Support ends on a plus, the others on a cost (cases 2, 4, 5, 6).
  - A soft steer in case 1: "Look closer if you want street and lot cleanup".
  - A value phrase in case 6: "it led few places".
  - Unsupported claims: "leads toward a certification" (case 5); "you need a referral and a GED" (case 6; the grader read the file as GED only, but the referral is in the file); "All three paths are open to you" (case 3); "what is listed about getting there" (case 4).
  - The app's fixed heading "What fits your answers" is itself "fits" wording.

## U33 cleanup (Dec 7): "fits" rejected, "What to weigh" heading, one-sentence longView, upside then cost, credentialEarned to Ari
One run, graded by a fresh grader on the same scale (no-taps case scaled to 10).

| # | Situation | Score | Time | Retry |
|---|---|---|---|---|
| 1 | No taps, no note | 8.8 | 4.4 s | – |
| 2 | Money this month | 9 | 4.4 s | – |
| 3 | Money can wait | 6 | 4.0 s | – |
| 4 | 20–30 h, bus | 9 | 9.0 s | longView 3>2 → ok |
| 5 | Curfew | 9 | 3.5 s | – |
| 6 | Two short programs | 7 | 8.1 s | summary 3>2 → ok |
| | **Average** | **8.1** | max 9.0 s | 2 |

- **Passed the gate:** 0 backups, and no answer tells the person which program to pick.
- **Soft wording (flags, not blockers):**
  - Case 3: "6 months at $0, which you said you could handle" leans toward Peer Support and stretches "a few months" to 6.
  - Case 2's summary names only the two programs that pay from Month 1.
  - Case 6 gives CashOut no cost.
- **Misstated or unsupported (the checker can't catch these; none are numbers):**
  - Case 1 says CashOut "asks for two shifts a week without a miss". The rule is that two missed shifts in a week ends the placement.
  - "GED or diploma" (case 1) comes from the requirement label "GED or high school diploma".
  - Case 3 adds "while training".
  - Case 4 says Overnight Resident Aide and Peer Support "list hours you may want to check", though Peer Support's 23 hrs/week is inside their range.

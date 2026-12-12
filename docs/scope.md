# Reroute — Scope for agents (source: approved PRD)

## Core feature
Put two or three paid programs side by side and see where each one actually led for people who went before you.

## Floor (week 11, no sign-in)
- Browse programs: pay in its original unit via formatPay; "Not specified" if missing.
- Outcome evidence: "X of Y reported a job within 90 days of leaving." Y = known yes/no answers only (unknowns excluded, not failures). Approved reports only. Hidden below 3. Show source, verification, count, date. No percentages.
  - Exception (Lance, Dec 10; changed Dec 11 from class dry-run feedback): the Compare "Where it led" figure shows its percent on screen as "6 of 7 (86%)", a whole number from the same counts (the Dec 10 hover/tap tip is removed). Only there: never anywhere else, and never to Ari or Ask another AI. (Edges: "under 1%" for a nonzero count that rounds to 0, "over 99%" for a count below the total that rounds to 100.)
  - Takeaway (Lance, Dec 11): one sentence per program under the Compare chart, written by code from the chart's numbers (never Ari): its shape and when, "if hired" when the pay depends on a hire; no digits beyond the chart's own labels, no ranking.
- Compare 2–3 programs: pay always the first row; no "best program" score.
- Ask Ari with a prewritten fallback.
- Every screen labeled "Sample data, not real opportunities."

## Full CRUD (week 12)
- Clerk navigator sign-in; role checked on the server.
- Navigators add/edit/confirm/retire programs (retire, never hard-delete).
- Participant reports saved as pending; navigators approve/reject.
- Three fictional sample routes. Display names decided Dec 6, 2026 (Lance), applied in U21: short-term income, steady training, combined pathway. Until U21 lands the code still says stipend chaser, slow and steady, smart stacker. Route ids and numbers unchanged.

## Path Builder (in scope since Dec 4, 2026: Shawn 1:1)
- Users pick 2–3 paths and see a month-by-month earnings projection per path: Year 1 by month, then Years 2, 3 and 5. Shows where people tend to stop (left early, no job yet, job ended) and the effort (hours, length).
- Code owns every number (`lib/projection`: pure functions). Ari only explains the long view later.
- Same evidence rules: approved reports only; outcome-based numbers hidden below 3 known answers; retired programs never count; missing inputs show as unknown, never guessed.
- No percentages: stops show as "X of Y"; yearly growth is stored in basis points and used internally only, never shown.
- Every projection is labeled "Projection from sample data — not a promise".
- No "best path" score; summaries only name which path earns most today, over Year 1, and at Year 5.

## Data model: two tables only (Clerk holds accounts; no User table)
- Program, OutcomeReport. Fields are decided per task (F1) with Lance.

## Pay display (formatPay, done in F2)
- Types: hourly, per_period (week/two_weeks/month), total, milestone, non_cash, not_specified. Integer cents.
- Conditions are three-state: confirmed → "(conditions apply)", reported → "(conditions may apply)", unknown (default) → nothing. Detail page shows "Requirements not listed. Ask at the info session or contact the program." when unknown.

## Ari contract
Server computes every number. Ari gets only the selected programs' computed data plus an optional "your situation" note. Fixed answer format; server rejects any number not in the input; fallback comparison on failure. Ari never recommends a program and says when the quick-cash option fits.

## Later (not now)
Doors, route sharing, status taps, Flyer Drop, Reroute Inside, mixed pay types, participant-reported conditions.

Meanings (Lance, Dec 7, 2026; shown on /whats-next tagged "Coming soon", no dates):
- **Reroute Inside:** plan your route before release, with lessons learned from people already home.
- **Flyer Drop:** paste a program flyer, and Reroute drafts a listing for a navigator to approve (Lance's new wording, Dec 8, U45; was "snap a photo").
- **My Route (preview only, U45):** save the routes you're weighing and come back to them.
- **Route sharing:** share your route to help the next person coming home. No names, and a navigator approves it first.

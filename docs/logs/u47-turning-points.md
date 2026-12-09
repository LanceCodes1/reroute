# U47 turning points on Routes (Tue Dec 8)

**Task (Lance):** on each road, three turning-point cards that open on tap replace the "Key moments" list. The first starts open. Closed cards show the label, the month and a short line; open cards show that month's amount and note, word for word. The chart pins match the cards. Branch `c-u47-turning-points` from origin/main `bcad410` (#63 merged). The top sample label, AppShell, Compare, Ari, the landing page and the database are untouched.

**Data check (before building):** every label matches its month and note in `src/lib/routes/sampleRoutes.ts`, so nothing was changed or invented.

| Road | Label | Month | Amount | Note, word for word |
|---|---|---|---|---|
| Tomas | Got stuck | 3 | $0 | "Gap between programs. Rent is due." |
| Tomas | Pivoted | 4 | $3,200 | "Best money yet, but the hours wear him down." |
| Tomas | What came next | 7 | $0 | "Burned out. Stopped going." |
| Tomas | year-end line | 12 | | note "No steady job yet." → "He ends the year with no steady job yet." |
| Denise | Money was tight | 1 | $2,500 | "Lower pay than the quick-cash options. She budgets tight." (the only note that says so) |
| Denise | Kept going | 5 | $2,500 | "Practicing for interviews." |
| Denise | What came next | 7 | $3,600 | "Job offer in IT support." |
| Andre | Needed cash now | 1 | $2,600 | "Quick cash while he looks for longer training." |
| Andre | Pivoted | 2 | $5,200 | "Finishes the short program while starting the longer one." |
| Andre | What came next | 8 | $3,400 | "Hired by a fire agency." |

**Built:**
- `src/lib/routes/turningPoints.ts` holds Lance's picks: label, month and a short line for the closed card.
  - `turningPoints(route)` adds that month's `incomeCents`, `note` and `programIds` straight from the route data.
  - `yearEndLine(route)` gives Tomas's plain line, from his Month 12 note.
- `RoutesView`: a "Turning points" region with three native `<details>` cards.
  - They open on tap, or with Enter/Space by keyboard, and work without JavaScript. The first starts open.
  - Closed: a number badge (1–3), the label, "Month N" and the short line.
  - Open: "$X that month.", the note, and the month's programs (linked when the app has them, as before).
  - Each card's tap area (`<summary>`) is at least 48 px tall.
  - The chevron rotates on open, with no transition under Reduce Motion; nothing slides.
- **Pins:** the chart pins are now the same three months, numbered 1–3 like the cards, so they don't rely on color alone. Before, `keyMoments` chose them.
- Kept:
  - `keyMoments.ts` and its tests (no longer used by the view).
  - The fictional and Sample data labels, the totals, the chart numbers, and the month-by-month list.
- **Short lines (written here, not data; plain, no judgment):**

| Road | Label | Short line |
|---|---|---|
| Tomas | Got stuck | "Between programs, with rent due." |
| Tomas | Pivoted | "Moved to a program that paid more." |
| Tomas | What came next | "Stepped away from the program." |
| Denise | Money was tight | "Lower pay while she trained." |
| Denise | Kept going | "Stayed with the fellowship." |
| Denise | What came next | "Moved from training to a job." |
| Andre | Needed cash now | "Took a quick paid program first." |
| Andre | Pivoted | "Started longer training as the first ended." |
| Andre | What came next | "Moved from training to a job." |

**Tests:**
- **New:**
  - `turningPoints.test.ts` (9): labels and months for all three roads; Denise's "tight" month; amounts and notes word for word; order; short lines checked for banned words; no invented points; Tomas's year-end line.
  - `turningPointsView.test.ts` (19): per road, the region with three cards and no Key moments; the first open; the closed and open content; 48 px; numbers matching pins; pins on the same months; totals, list and label kept; Tomas's line.
  - `e2e/u47-turning-points.spec.ts` (7, at 390 and 1280): all three roads' cards and months, the first open, pins on the same months; tap to open with amount and note; Enter opens and closes with a visible focus ring; Reduce Motion with no animations; no sideways scroll.
  - Red first: the unit files ran before the module and the view change existed; the e2e had 7/7 failing on production (the old list).
- **Changed with Lance's approval** (old Key moments list and pin months; each reason is also a comment at the change):
  - `u40RoutesView.test.ts`:
    - "chart and key moments sit together" now finds the Turning points region.
    - "a key moment in a program month links that program" now checks the Pivoted card (Month 4, Studio Crew Pathway).
  - `e2e/routes.spec.ts`:
    - Three Key moments with "Month 3…"/"Month 12…" became three cards: Got stuck, Month 3 and What came next, Month 7.
    - Combined pathway's "Month 8: Starts a job" became Month 8 in Turning points.
    - The month-list check now finds its own `<details>` by its "See it month by month" text, since the cards are `<details>` too.
  - `e2e/u40-routes-stack.spec.ts`:
    - "all three key moments on the first screen" now checks the three card headers.
    - The two program-link checks open the Pivoted card first, since it starts closed.
- **Results:**
  - vitest 1701 passing · tsc · lint · build clean.
  - Routes specs at 390 and 1280: `u47-turning-points`, `routes`, `u40-routes-stack`, `demo-polish`, `keyboard-motion`. 94 passed over 2 repeats.

**Screenshots (outside the repo):** `/Users/lancegonzalez/Projects/reroute-u47-screenshots/` has all three roads at 390 and 1280.

**Reviewer (fresh, task text verbatim, all nine months checked by hand against the data):** no high.
- **Fixed:**
  - Medium: Tomas's Month 7 short line "Stepped away from programs." overstated the data (he returns for a half month in Month 8). It is now "Stepped away from the program."
  - Medium: the log and PROGRESS line are now committed.
  - Low: the routes.spec month-list selector change now has a logged reason.
  - Low: the Combined pathway check names "What came next" again, not only "Month 8".
  - Low: a road with no turning points shows no empty box.
- **Lance's call:** the nine short lines on the closed cards (table above) are new words, not his. Please approve or edit them.
- **Noted:** the first-screen check now looks at the three closed card headers (the old check covered whole list items); `keyMoments.ts` is kept but no longer used by the view.

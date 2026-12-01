# F6 — Program detail

## Decisions (locked by Lance)
- Route /programs/[id]. F5 card names become links here. Unknown or retired id → not-found page ("Program not found" + link back to /programs).
- Layout: "← All programs" link; "Sample data, not real opportunities." banner; name (font-heading), org · area, shortDescription, duration, info link if infoUrl; Pay block; Outcome box.
- Pay block: payText, then by conditions:
  - confirmed → the note (or "Conditions apply. Ask the program for details." if note is null)
  - reported → "Participants reported conditions may apply."
  - unknown → "Requirements not listed. Ask at the info session or contact the program."
- Outcome box:
  - shown → "{X} of {Y} got a job within 90 days of leaving" (same size as pay, neutral color); definition line "Counts navigator-approved reports from people who left at least 90 days ago. Unknown answers aren't counted as no."; source line e.g. "4 navigator-verified · 6 self-reported" (omit zero parts); "{n} outcomes unknown (not counted)" only if n>0; "{n} still in their 90-day window" only if n>0; "Most recent exit counted: {Mon YYYY}".
  - hidden → "Not enough reports yet — fewer than 3 known outcomes so far."
  - error → "Outcome data unavailable" (pay block still shows).
- "Last confirmed {Mon D, YYYY}" when lastConfirmedAt exists. All dates in Pacific.
- DB down → src/app/programs/[id]/error.tsx with Retry. Request-time data: connection() + Suspense. Evidence numbers never green/red, no score/rank/best/percent.
- Seed fix: LAST_CONFIRMED in src/data/seedData.ts becomes 2026-11-01T20:00:00Z (noon Pacific). Re-seeding Neon is a separate step that needs Lance's OK.

## formatPacificDate(date, style: "day" | "month") — src/lib/formatPacificDate.ts
- D1. 2026-11-01T20:00:00Z, "day" → "Nov 1, 2026"
- D2. 2026-11-01T00:00:00Z, "day" → "Oct 31, 2026" (proves Pacific, not UTC)
- D3. 2027-01-01T05:00:00Z, "day" → "Dec 31, 2026" (year boundary)
- D4. 2026-07-17T00:00:00Z, "month" → "Jul 2026"
- D5. invalid Date → throws

## toProgramDetail(program, reports, now) — src/lib/toProgramDetail.ts
Output exactly: { id, name, orgName, area, shortDescription, duration, infoUrl, payText, conditions, outcome, lastConfirmed }
- conditions: { kind: "confirmed", note: string | null } | { kind: "reported" } | { kind: "unknown" }
- outcome: { kind: "shown", jobCount, knownCount, unknownCount, tooEarlyCount, verification: { selfReported, navigatorVerified, orgConfirmed }, latestExit } | { kind: "hidden" } | { kind: "error" }
- latestExit = formatPacificDate(latestExitDate, "month"); lastConfirmed = formatPacificDate(lastConfirmedAt, "day") or null.
- Reuse toPayInfo (export it from toProgramCard.ts if needed), formatPay, programOutcomes. No new counting. Data only; UI owns words.
- try/catch around programOutcomes only → { kind: "error" }.

All tests use now = 2026-12-18T00:00:00Z and seed data unless noted.
1. CashOut Crew → payText "$22–$28/hr (conditions apply)"; conditions { kind: "confirmed", note: "Top rate requires perfect weekly attendance" }; shown 2 of 11, unknown 0, tooEarly 0, verification { selfReported: 11, navigatorVerified: 0, orgConfirmed: 0 }
2. Gold Coast Solar Fellowship → payText "$25/hr"; conditions { kind: "unknown" }; shown 8 of 10; verification { 6, 4, 0 }; latestExit "Jul 2026"
3. Studio Crew Pathway → conditions { kind: "reported" }; shown 3 of 8; unknownCount 1
4. Community Health Worker Fellowship → shown 5 of 7; unknownCount 3; verification { 0, 7, 0 }
5. Ridgeline Fire & Trail Crew → payText "$1,200 every 2 weeks + lunch"; verification { 0, 0, 8 }
6. Next Level Tech Fellowship → payText "$2,500/month + laptop"; outcome { kind: "hidden" }
7. Chair Ready Barber Apprenticeship → payText "Not specified"; shown 4 of 6 (pending/rejected ignored)
8. Too early: synthetic program, 3 approved matured "yes" reports + 2 approved reports exited 30 days before now → shown 3 of 3, tooEarlyCount 2
9. One report with invalid exitDate → outcome { kind: "error" }; payText and conditions still present; no throw
10. Missing fields: duration null or "  " → "Not listed"; area blank → "Not listed"; shortDescription null → null; infoUrl null → null; lastConfirmedAt null → null
11. conditionsStatus "confirmed" with conditionsNote null → { kind: "confirmed", note: null }
12. Any seed program → lastConfirmed "Nov 1, 2026" (red until the seed fix in step 2)
13. Output has exactly the 11 keys above, and JSON.stringify(output) for every seed program contains no "score", "rank", "best", or "%"
14. conditionsStatus "confirmed" with conditionsNote "  " → { kind: "confirmed", note: null }

## Known limitations
- Unknown or retired ids show the not-found UI but return HTTP 200, because the route streams (the shell is sent before the database lookup). Next adds `noindex`. Revisit at L6.
- The info link renders only when `infoUrl` is set, and no seed program has one (fictional data), so the link is not exercised yet. Planned for N2/N3: a link is required (or a navigator marks "No link found"); https only; the seed gets example.org links; navigator confirm checks the link matches the org; and a "No program link listed. Ask for one before you sign up." line shows when missing.

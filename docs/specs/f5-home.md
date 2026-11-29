# F5 — Program list

- Route: /programs is the list. / redirects to /programs until M3 replaces it with the landing page.
- Query: active programs only (status = active), ordered by name A→Z, each with ALL its reports (programOutcomes does the approved-only filtering). Request-time data: await connection() inside a <Suspense> boundary (cacheComponents is on; see AGENTS.md / bundled Next docs).
- Banner at top: "Sample data, not real opportunities."
- Card shows: name, orgName, area, payText, outcome line.
  - shown → "{jobCount} of {knownCount} got a job within 90 days of leaving"
  - hidden → "Not enough reports yet"
  - error → "Outcome data unavailable" (only that card; the page still renders)
- Evidence numbers in one neutral color (never green/red). No score, rank, "best", or percent. Use theme tokens (bg-background, bg-card, text-primary, font-heading).
- No link to a detail page yet (added in F6).
- Empty state: "No programs to show yet."
- Cleanup: delete src/app/spike. Layout metadata title "Reroute | See where paid programs lead" plus a one-line description.

## toProgramCard(program, reports, now) — locked test cases

Output exactly { id, name, orgName, area, payText, outcome }, where outcome is
{ kind: "shown", jobCount, knownCount } | { kind: "hidden" } | { kind: "error" }.
Returns data only; the card component owns the words.
Converts Program null fields → undefined before calling formatPay. Wraps programOutcomes: if it throws, outcome = { kind: "error" } and toProgramCard does not throw.
All tests use now = 2026-12-18T00:00:00Z and seed data from src/data/seedData.ts.

1. Gold Coast Solar → payText "$25/hr", shown 8 of 10
2. CashOut Crew → "$22–$28/hr (conditions apply)", shown 2 of 11
3. Big Rig Academy → "No cash — Class A CDL training ($6,000 value), DOT physical", shown 6 of 7
4. Next Level Tech → "$2,500/month + laptop", { kind: "hidden" }
5. Chair Ready Barber → "Not specified", shown 4 of 6 (pending/rejected ignored)
6. Null fields: hourly, amountCents 2000, every other pay field null → "$20/hr", no throw, no range
7. One report with an invalid exitDate → { kind: "error" }, payText still present, no throw
8. area missing or blank ("  ") → "Not listed"
9. Output has exactly the 6 keys above

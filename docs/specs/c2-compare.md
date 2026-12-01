# C2 — Compare screen (decisions locked by Lance)

- Route /compare?ids=a,b,c. Selection lives in the URL (shareable, server-rendered).
- Picking (step 4): "Compare" checkbox on each /programs card; other checkboxes disable at 3. Client state only on the list.
- Sticky bar (decision change): shows from the 1st pick. 1 → "1 picked — pick 1 or 2 more" (button disabled); 2 → "2 picked"; 3 → "3 picked (max)". Button "Compare →" is enabled at 2–3 and links to /compare?ids=... in pick order. "Clear" resets the picks.
- Order: the order picked (URL order). Never sorted by pay or outcome.
- Layout: mobile first, row by row. Rows in comparePrograms order: Pay, Where it led, Verified by, Duration, Area. Each row shows every picked program (program name above each cell). md+: grid with one column per program.
- The comparison view starts with "← All programs" (styled like F6's back link), above the notes.
- Program headers: name links to /programs/[id]; "Remove" link goes to /compare with that id removed.
- Where it led cell: shown → "{X} of {Y} got a job within 90 days of leaving" + "Most recent exit: {Mon YYYY}" (formatPacificDate month); hidden → "Not enough reports yet". Definition line once under the row: "Counts navigator-approved reports from people who left at least 90 days ago. Unknown answers aren't counted as no."
- Verified by cell: same as F6 source line, omit zero parts, e.g. "4 navigator-verified · 6 self-reported"; hidden → "—".
- Notes at top (only when they apply): missing → "1 program couldn't be found and was removed." (plural "N programs couldn't…"); too many → "You can compare up to 3 programs. Showing the first 3."; anyHidden → "Some programs don't have enough reports yet, so their outcome isn't shown."
- Fewer than 2 programs after cleanup → the notes that apply (missing / too many) above "Pick 2 or 3 programs to compare." + "← All programs" + "See an example: CashOut vs Gold Coast vs Big Rig" (/compare?ids=prog-cashout-crew,prog-gold-coast-solar,prog-big-rig-academy).
- comparePrograms throws → "Comparison unavailable" + "← All programs" (try/catch around comparePrograms only). DB down → src/app/compare/error.tsx with Retry.
- Sample-data banner at top. Query active programs only. Evidence numbers neutral, same weight as pay; no score/rank/best/percent. Request-time: searchParams promise passed into an async child inside <Suspense> (same pattern as F6 params).

## parseCompareIds(raw: string | string[] | undefined) — src/lib/parseCompareIds.ts
Output exactly { ids: string[], extraCount: number }. Pure; no DB.
1. "a,b,c" → { ids: ["a","b","c"], extraCount: 0 }
2. undefined → { ids: [], extraCount: 0 }
3. "" → { ids: [], extraCount: 0 }
4. " a , b " → ids ["a","b"] (trimmed)
5. "a,,b," → ids ["a","b"] (blanks dropped)
6. "a,b,a" → ids ["a","b"] (dedupe, first one wins)
7. "a,b,c,d" → ids ["a","b","c"], extraCount 1
8. ["a,b","c"] (repeated key) → ids ["a","b","c"]
9. "c,a,b" → ids ["c","a","b"] (order kept)
10. "a,a,b,c" → ids ["a","b","c"], extraCount 0 (dedupe before the cap)
11. Output has exactly the 2 keys

## matchSelection(ids, programs) — src/lib/matchSelection.ts
programs: objects with at least { id }. Output exactly { ordered, missingCount }. Generic so full Prisma rows pass through unchanged.
12. ids ["c","a"], programs [a,c] (DB order) → ordered [c,a], missingCount 0
13. ids ["a","x","b"], programs [a,b] → ordered [a,b], missingCount 1
14. ids ["x","y"], programs [] → ordered [], missingCount 2
15. A program whose id isn't in ids is left out
16. Output has exactly the 2 keys

## Known limitations
- The "Comparison unavailable" and DB-down paths are not exercised: the seed has no bad data. Revisit at L3.

## togglePick(selected, id, max = 3) and buildCompareHref(ids) — src/lib/comparePick.ts
17. togglePick: [] + "a" → ["a"]
18. togglePick: ["a"] + "b" → ["a","b"] (pick order kept)
19. togglePick: ["a","b"] toggle "a" → ["b"]
20. togglePick: ["a","b","c"] + "d" → ["a","b","c"] (full: ignored)
21. togglePick: ["a","b","c"] toggle "b" → ["a","c"]
22. togglePick never mutates the input array
23. buildCompareHref: ["a","b"] → "/compare?ids=a,b"
24. buildCompareHref: ["a b","c"] → "/compare?ids=a%20b,c" (each id encoded)

# b-demo-props: protect the Demo Day review props on prod (Lane B, Dec 14, 2026)

Lance's ask: the review step must still demo on prod, again and again. Approve, Reject (including withdrawing your own flyer) and Retire on the fixed demo items must change nothing. The change is code only, with no database or schema change.

- **`src/lib/demoProps.ts`** holds the fixed IDs:
  - program `cmxmb5gbl000002mfvmw3nhss` (the Sunline flyer, pending),
  - reports `rep-chair-07`, `rep-chair-08` and `rep-coastline-10` (pending),
  - `DEMO_LINE` = "Demo item: kept for the demo, nothing changed.",
  - `isDemoProgram` and `isDemoReport` (exact match after trimming).
- **On the server:** the role check still comes first, so a non-navigator is refused and is never told the item is a demo item. After it:
  - `reviewFlyer` (Approve and Reject, and so the withdraw) returns `{ ok: false, demo: true }` before any database call.
  - `reviewReport` (approved and rejected) does the same.
  - `retireProgram` does the same.
- **Actions:**
  - The flyer actions and Retire redirect to `/navigator?saved=demo_kept`. The page shows `DEMO_LINE` in the calm banner style, not the red "failed" one.
  - The report form returns `{ message: DEMO_LINE }`.
  - Buttons and layout are unchanged.
- **Not covered, because they weren't asked for:** Un-retire (it can't act on a pending item anyway), Confirm (it only stamps `lastConfirmedAt`), and Edit.
- **Tests first:**
  - `src/lib/__tests__/demoProps.test.ts` (18 tests): the list, the cores returning the demo result with no write, the role check first, and other IDs unchanged.
  - `src/lib/__tests__/demoPropsActions.test.ts` (5 tests): the real server actions with Clerk and Prisma as stand-ins. Demo items cause zero Prisma writes and the calm line. Other items still write. The page maps `demo_kept` to the calm line.
  - Red first: 14 failed and 9 passed (the "other items unchanged" cases), then 23 of 23 green.
  - No existing test changed. No e2e test clicks anything on prod.
- **Checks:**
  - tsc and lint are clean. Unit tests: 195 files, 2,606 passed, 2 skipped. The build is clean.
  - Local run on port 3005 under the lock (with a trap, network 5 of 5): navigator, navigator-crud, navigator-regular-user, flyer-drop, flyer-participants and flyer-sample-tray gave 34 passed and 21 skipped. The skips are opt-in: navigator CRUD needs the navigator test account. Lock and port released.
- **Preview smoke, run once** on `47b2806` under the lock (network 5 of 5 = 200, SMOKE_REQUIRE_ARI=1, 2 workers) against https://reroute-git-b-demo-props-lance-codes-1.vercel.app: **633 passed, 30 skipped, 0 failed**, with no retests. Stopped for Lance's "ship it".

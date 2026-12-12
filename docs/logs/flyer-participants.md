# Flyer Drop v2: participants (started Wed Dec 9, night)

**Plan approved by Lance (Dec 9).**
- Answers: one reading at a time AND one flyer waiting per person; a navigator may reject (withdraw) their own submission, only approve is blocked; the v1 navigator flow keeps saving straight to live; add the Browse link; the wording is OK as written; the demo uses two accounts (a participant sends, Lance's navigator account approves).
- Branch `a-flyer-participants` from `origin/b-flyer-drop` (a107911). Merge `origin/main` in when tag `demo-safe-2026-12-09c` appears.
- Cut line: Thu Dec 10, 6 PM.

## Done tonight (tests first; no database command of any kind)
1. **The Un-retire back door is closed** (core and wiring).
   - `splitByStatus` returns active / **waiting** (pending) / retired, so a pending flyer is never listed beside Un-retire.
   - Un-retire is one conditional write (`unretireWhere`): retired only, and never the caller's own submission. A null sender is spelled out, because SQL `submittedBy <> x` is not true for NULL.
   - Refusals: `notRetired` (pending or active) and `ownSubmission`. Both currently show the existing "couldn't update" banner, so no new words.
2. **Schema and migration SQL, written offline.**
   - Made with `prisma migrate diff --from-schema <main's schema> --to-schema prisma/schema.prisma --script`, which compares two files and touches no database. `prisma generate` (code only) was run.
   - `prisma/migrations/20261210002307_add_pending_program_submission/migration.sql`:
     ```sql
     ALTER TYPE "ProgramStatus" ADD VALUE 'pending';
     ALTER TABLE "Program" ADD COLUMN "submittedBy" TEXT;
     ```
   - **Not applied anywhere.**
   - Seed programs say `submittedBy: null`.
3. **Off switch:** `FLYER_DROP_PARTICIPANTS_DISABLED=1`, with `FLYER_DROP_DISABLED=1` turning it off too. `flyerParticipantsEnabled`, on by default.

## Existing test changes (Lance approved; reasons dated in each file; same strength)
- `lifecycleConfirm.test.ts`: three groups, plus "pending never lands in retired".
- `programLifecycle.test.ts`: the stand-in has the caller id, `activateRetired` and `findStatus`. Test 7 checks the conditional write; test 10 lists the new operations, still with no delete. New tests 11 to 16.
- `navigatorActionsGate.test.ts`: the un-retire write is `program.updateMany` (conditional), no longer `program.update`.

## Checks
- `tsc` and lint clean, 2,010 unit tests pass, build clean (the program pages run at request time; no database read at build).

## Known until the migration runs
- This branch's code reads `submittedBy`. **Its Vercel preview will error on program pages** until the column exists. That's expected, and it's why the order is migrate first, then merge.
- Never merge before the migration.

## Tomorrow after 9 AM (each step only with Lance's OK)
1. Lance makes the Neon restore point.
2. `npx prisma migrate status --config prisma7.config.ts` (read only): expect 5 applied, 1 waiting, no drift. Anything else: stop.
3. `npx prisma migrate deploy --config prisma7.config.ts`.
4. `migrate status` again: all applied.
5. Then: visibility (public filter tests, plus a global omit of `submittedBy`), submit and review cores, limits, the AI check, the navigator queue, the participant page and the Browse link, review, smoke.

## Night, part 2 (Dec 9): everything that doesn't need the database (tests first, stand-ins only)
- **Merged `origin/main`** once tag `demo-safe-2026-12-09c` appeared (11f0032). No conflicts.
- **Visibility:** the tests now cover all 7 public program queries, MCP included, with a pending row in the fake table. `PROGRAM_OMIT` leaves `submittedBy` out of every program row by default in both Prisma clients. Only the navigator page and the actions ask for it by name.
- **Submit core** (`submitFlyerDraft`):
  - order: off switch, sign-in, the form's validation, one waiting per person, 3 sends a Pacific day (counted in the database), then one create
  - the server sets pending, the sender, conditions Unknown, `UNVERIFIED` and no confirm date
- **Review core** (`reviewFlyer`):
  - approve = active, reject = retired
  - pending only, in one conditional write
  - approving your own is refused; rejecting your own is allowed
- **AI kind check:**
  - `kind` (program_flyer / not_a_flyer / abusive) is required in the schema, and the prompt explains it
  - code refuses anything else with Lance's words, and also refuses an answer with neither a name nor an organization
  - a refused read still counts
- **Participant reads:** `/api/flyer-drop/participant` takes any signed-in person, 3 a Pacific day under its own count key (`flyerDropParticipant`), one at a time, off switches first. The navigator route is unchanged.
- **Actions:**
  - `src/app/navigator/flyerActions.ts` (approve and reject, two-step)
  - `src/app/flyer-drop/actions.ts` (send, one at a time)
  - Both are gate-tested in `flyerActionsGate.test.ts`. They sit in their own files, so the existing `navigatorActionsGate` guard list didn't need editing. Each new file has its own "exports only these" guard.
- **Navigator queue:** "Waiting for you" above Pending reports, oldest first.
  - Each row: name, organization and pay, "Submitted by a participant", the date sent, Edit, Approve, Reject.
  - Your own flyer shows "You sent this one. Another navigator has to approve it." instead of Approve.
  - Rejected participant flyers are labeled in Retired, and your own has no Un-retire. The sender id never reaches the page (render-tested).
- **Participant page `/flyer-drop`:**
  - signed out: "Sign in to send a flyer." and Sign in, which returns to the page
  - signed in: v1's photo panel, then the draft, then **Send to a navigator**
  - after sending: "Sent. A navigator will check it before it shows up." and "You can send N more today."
- **Browse link:** "Know a paid program that's missing? Send its flyer." under the list, as a teal-green outline. It's hidden when the participant switch is off.
- **Proxy matcher:** adds `/flyer-drop` and `/api/flyer-drop/participant`.
- **Small type change:** `toPayInfo` takes just the pay fields. Type only; every caller is unchanged.

**Existing test changes (all on Lance's approved list, reasons dated in each file):**
- `programVisibility.test.ts`: a pending row, and all 7 files listed.
- `flyerDrop.test.ts`: `ANSWER` gains `kind: "program_flyer"`, for the schema test.
- `homeAndFirstStop.test.ts`: two more matcher entries.
- Nothing else changed.

**Checks:**
- `tsc` and lint clean, 2,109 unit tests pass, build clean.
- No database command, no local server, no browser test.

### Flags for Lance
1. **New words, not in the approved plan:**
   - cap: "You've sent 3 flyers today. You can send more tomorrow."
   - the participant intro on `/flyer-drop`
   - "Flyer approved. It's live on the public pages now." and "Flyer rejected. It's in Retired programs."
   - "Yes, reject", "Approving…", "Rejecting…"
   - "Sent {date}" on queue rows
   - "Back to programs"
   - "Still sending your last flyer. Try again in a moment."
   - "Something went wrong sending. Please try again."
2. **An AI answer with no `kind`** falls back to the code check instead of being refused, so the existing `route.test.ts` and injection stand-ins (which have no `kind`) didn't need changing. Real answers always have `kind`, because structured output requires it.
3. **The participant form still shows the conditions picker** (the v1 form). The server always saves Unknown, so a participant's pick is ignored. Hiding it there would be a small form change.
4. **Who approved or rejected isn't stored**: no column, per the one-change plan.
5. Participant flyers get `isSample = true` (the default).

### After the migration (each step with Lance's OK)
1. Lance makes the restore point; then `migrate status`, `migrate deploy`, and `migrate status` again.
2. A local production build: e2e for the queue, `/flyer-drop`, the Browse link and the existing navigator and Flyer Drop specs, at 390 and 1280, light and dark. New e2e tests first. Nothing that writes to the database runs without Lance's OK.
3. A fresh reviewer, fixing any high issues.
4. Lance's two-account run on the preview with the fictional flyer.
5. What's next wording (approved in the plan) at ship time, then the preview smoke.

## Lance's calls on the flags (Dec 9, night)
- **Approved:** every new word in the flag list, as written; the `kind` fallback; `isSample` left at its default.
- **"Who approved or rejected" is not stored in v1.** It moves to the after-Demo-Day list below.
- **Changed (tests first):** the participant form on `/flyer-drop` no longer shows the conditions picker, since the server always saves Unknown. `ProgramForm` and `FlyerDrop` take `hideConditions` (off by default), and only `/flyer-drop` turns it on. The conditions note and "Where you learned this" stay. The navigator form is exactly as before; a render test checks the picker and its three choices. Red first (2 failed), then 2,112 pass. tsc and lint clean, build clean.

## After Demo Day (not planned now)
- Store who approved or rejected a flyer (for example `reviewedBy` / `reviewedAt` on Program). That needs another additive migration and Lance's OK.

## Nav item: "Send a flyer" (Lance approved, Dec 9 night; tests first)
- **Sidebar:** "Send a flyer" with a camera icon, right under Build my stack.
- **Phone:** the same item in the More sheet under Build my stack. The bottom bar is unchanged.
- **Highlighting:** highlighted on `/flyer-drop`, and More is active there on phones.
- **Shown only when the participant feature is on.** The layout reads `FLYER_DROP_DISABLED` and `FLYER_DROP_PARTICIPANTS_DISABLED` on the server and passes `flyerNav` to the frame and its loading copy. `navItems` and `mobileNav` take `{ flyer }`, off by default, so a missing flag hides the item.
- **Note:** pages built ahead of time read the switches at build time, so flipping a switch needs a redeploy (as with any Vercel env change).
- **Tests:**
  - new `flyerNav.test.ts`: the lists on and off, the More sheet only, highlighting, the rendered sidebar (position, camera icon, current page) and the layout wiring
  - red first (5 failed), then 2,119 pass; tsc, lint and build clean
- **Pinned tests changed (Lance approved: sidebar and More lists; same strength; reason dated in the file):**
  - `e2e/u43-frame.spec.ts`: the exact sidebar list and the exact More list each gain "Send a flyer" under Build my stack
  - these run in the browser tomorrow with the rest
  - the unit pins (`appShell.test.ts`, `appFrame.test.ts`) needed no change: they render with the feature off, the default

## Migration day (Dec 10)
- **Restore point:** Lance created the Neon backup branch `backup-before-flyer-dec10` (full copy of production, Dec 10, 3:01 PM PT; never auto-deletes).
- Migration file checked before any database command: only `ALTER TYPE "ProgramStatus" ADD VALUE 'pending';` and `ALTER TABLE "Program" ADD COLUMN "submittedBy" TEXT;` (nullable). Nothing else.
- **Lance's OK, then applied:** `migrate status` showed 5 applied and only `20261210002307_add_pending_program_submission` waiting. `migrate deploy` applied it, and the second `migrate status` said "Database schema is up to date!" (6 of 6). No other database command ran.
- Next: merge origin/main, then browser tests (new first), then a preview for Lance's check. Never merge to main.

## Merge of origin/main (b45cf14, Round 3) — Dec 10
- Two conflicts, the same shape: `layout.tsx` and `AppShell.tsx`. Round 3 added `storyHref` to the same lines where this branch added `flyerNav`. Resolved by keeping both props, with nothing else changed.
- My new `flyerNav.test.ts` #7 matched the old exact lines; its two expected strings now carry both props (still exact matches; the test is new on this branch, not a pinned main test).
- Full run: `fallbackAnswer` #14 timed out once at 5.5 s (5 s limit) under parallel load; it passes alone (16/16). It isn't touched by this branch: flagged, not changed.

## Browser tests (Dec 10, local production build on port 3107; my own server, stopped by port)
- **New `e2e/flyer-participants.spec.ts` (21 tests), written first. It never makes a Claude call and never writes:**
  - Signed out:
    - the participant route returns 401 with no-store, and GET returns 405
    - `/flyer-drop` shows the sign-in line plus a Sign in link back to the page
    - the Browse link (teal-green outline) opens `/flyer-drop`
    - no public page shows the participant label
  - The nav item: in the 1280 sidebar and in More at 390; it highlights correctly.
  - A participant at 390 and 1280:
    - the stand-in draft fills the form, with no conditions picker
    - Send to a navigator posts once and is blocked
    - the Sent panel lines (2 left, 0 left, odd address)
  - A navigator, read only: "Waiting for you" sits above Pending reports. Nothing is clicked.
  - AA in light and dark at 390 and 1280.
- **Bug found and fixed (tests first):** at 390 px the Browse flyer link's one-line text was 381 px inside a 356 px button, so `/programs` scrolled sideways (398 px). It was caught by the existing `programs-layout` and `u43-frame` checks. A new 390 test failed first; the link now wraps and grows from 52 px. Then it passed.
- **Result:** the new spec plus `navigator`, `navigator-regular-user`, `flyer-drop`, `u43-frame`, `programs-layout`, `bottom-nav`, `round-3`, `r3-polish`, `smoke`, `states` and `whats-next` all passed, 101 of 101. Unit tests: 2,136 pass; tsc, lint and the build are clean.
- My own new-test fix: the queue test's section locator pointed back at `main`; it now uses the "Waiting for you" region.
- **Preview (b9293e8):** `reroute-git-a-flyer-participants-lance-codes-1.vercel.app`. The Vercel build succeeded. Read-only run there of `flyer-participants`, `u43-frame` and `programs-layout`: 32 of 32 passed. Waiting for Lance's preview check (two accounts). No PR opened and nothing merged.

## Lance's preview check: passed (Dec 10, driven in his Chrome while he watched)
- A participant uploaded a fictional sample flyer, and every field filled correctly. Code added `https://` to the link.
- **Send worked:** "2 more today". The flyer stayed off Browse while it waited.
- It showed under "Waiting for you" with no Approve for its own sender ("You sent this one…").
- Reject moved it to Retired.

## Back door closed: un-retire of your own rejected flyer (Lance, Dec 10; tests first)
- **The question:** a rejected participant flyer sits in Retired. Can its sender, even a navigator, make it public with Un-retire, or by editing it and then un-retiring? The rule should match Approve: only someone other than the sender, checked on the server.
- **Result: already closed on the server; now proven, with a clearer message.**
  - **Un-retire** is one conditional write (`unretireWhere`): retired only, and `submittedBy` is null or not the caller. The sender's Un-retire changes nothing.
  - **Edit:** the form parser keeps only program fields, and the edit writes only the validated data. Posting `status=active`, an empty `submittedBy`, `verificationStatus=VERIFIED` or `lastConfirmedAt` gets nothing through. So after an edit, Un-retire is still refused.
  - **Approve after a rejection** does nothing for anyone; only pending flyers can be approved.
  - **Another navigator** can still Un-retire it, which is the same rule as Approve. Programs with no sender (added by a navigator) un-retire as before.
- **Tests:**
  - `flyerUnretireDoor.test.ts` (6): the core sequence on an in-memory table that applies the real filters with SQL NULL rules
  - `flyerUnretireActions.test.ts` (4): the real server actions with Prisma stand-ins that record the arguments
- **Red first:** 1 failed, because the sender's refused Un-retire showed the generic "Couldn't update that program." The fix: the action now shows the same line as Approve ("You sent this one. Another navigator has to approve it.", `saved=flyer_own`). The other 9 passed from the start; they prove the door was already shut.
- **Checks:** 2,146 unit tests pass; tsc and lint are clean.
- **Note (by design, not a door):** v1 still lets any navigator add a program straight to live with Add program (Lance's decision). The rule above stops a participant flyer from skipping review, not a navigator typing a listing by hand.

## PR #89 and the preview smoke (Dec 10, da6d87c)
- PR #89 is open. GitHub checks pass (Vercel and Vercel Preview Comments).
- **Full preview smoke, `SMOKE_REQUIRE_ARI=1`, 2 workers:** 450 passed, 4 failed, 3 skipped (the opt-in specs).
- **Retest rule (each alone, 5 runs, 15 s apart): all 4 passed 5 of 5.**
  - Two failed at sign-in with Clerk's "Too Many Requests": `flyer-drop` AA light 1280 and `flyer-participants` navigator queue 390.
  - Two `demo-polish` Compare demo trio checks (1280×800 and 1024×640) couldn't find an element during the busy full run.
- Not merged. Waiting for "ship it".

## Ship: PR #89 merged (Dec 10)
- **Lance said "ship it":** he accepted the 4 failures that passed on retest. PR #89 was merged with a merge commit, **425950b**, and production deployed (Vercel: success; `/flyer-drop` is live).
- **First production smoke: not valid, so not counted.** Two problems:
  - It ran from the `a-flyer-samples` checkout, so it included `flyer-sample-tray.spec.ts` against production, where the tray isn't deployed. Those tray failures were expected and say nothing about production.
  - Partway through, the Mac's internet dropped: most of the 276 failures were `net::ERR_INTERNET_DISCONNECTED`. The run ended at 190 passed, 276 failed, 3 skipped. Nothing on the site was at fault: once the network came back, production answered 200.
- **Production smoke rerun**, from branch `a-log-89` at origin/main = 425950b (the tray spec isn't in that checkout), on https://reroutenav.com with `SMOKE_REQUIRE_ARI=1` and 2 workers: **454 passed, 0 failed, 3 skipped** (the opt-in specs). No retests were needed.
- **Tagged:** `demo-safe-2026-12-10a` on 425950b; only the tag was pushed. No rollback.
- **Lesson:** run a production smoke only from a checkout of exactly what's deployed (origin/main), and check the network first.

## "Try a sample flyer" tray (branch a-flyer-samples, from a-flyer-participants; Lance approved the plan and answers, Dec 10)
- **Lance's answers:**
  - 6 tiles, 4 of them new
  - Claude renders the new ones from HTML
  - words approved: "No flyer handy? Try a sample." and "Sample flyer — fictional program"
  - no separate off switch
- **Flyers:** `public/sample-flyers/` holds:
  - the two we had: Bridgeway (flat) and Harbor Lights (corkboard photo)
  - 4 new, rendered by `e2e/fixtures/make-sample-flyers.mjs`:
    - Northgate Urban Farm Crew ($400 a week)
    - Lakeview Forklift & Warehouse Pathway ($1,500 in 3 milestones)
    - Sunline Solar Install Bootcamp ($3,000 total, plus a bus pass, boots and tools)
    - Open Door Customer Service Academy (pay not stated)
  - Each has the footer "Sample flyer — fictional program" and a `.example.org` link, and a WebP thumbnail (12–20 KB).
- **How it works:**
  - One manifest: `src/lib/flyer/sampleFlyers.ts`.
  - `SampleFlyerTray` shows teal-green outlined buttons, 2 columns on phones and 3 on wider screens.
  - Click, Enter or drag onto the photo panel. The sample is fetched from our own static files and goes through the same `read()` path: shrunk to a JPEG of 1,600 px max, then sent to the same route under the same daily cap. Nothing is stored.
  - A desktop image file dropped on the panel is read the same way.
  - Only `/flyer-drop` and the navigator's Add from a flyer turn it on; v1's default is unchanged.
- **Flag:** a sample counts as a reading, so 3 participant demos use up that account's day; navigators have 20.
- **Tests:**
  - unit and render (`flyerSampleTray.test.ts`, 10): written first and seen failing (module missing). One of my own count checks was fixed before it ever passed: the aria-label also contains the label, so it now counts only the visible label.
  - e2e (`flyer-sample-tray.spec.ts`, 12): written after the wiring, not before (flag). Covers click on both pages at 390 and 1280 (one JPEG of at most 1,600 px, under 4 MB, the draft fills), keyboard Enter, drag onto the panel, all 12 files served, no tray when signed out, and AA in light and dark.
- **Checks:** 2,156 unit tests pass; tsc, lint and the build are clean. Local production build: tray plus `flyer-drop`, `flyer-participants`, `u43-frame`, `navigator` and `programs-layout`, 64 of 64.

## Tray PR prep: merge, two small fixes (Dec 11)
- **Merged** `origin/main` at tag `demo-safe-2026-12-10b` (92e5cdc, Lane B's chart-percent) into `a-flyer-samples`: clean. Also merged the local `a-log-89` log commit (the PR #89 ship entry); the only conflict was this log, and both entries were kept.
- **Order note (flag):** the tray's e2e spec (`flyer-sample-tray.spec.ts`) was written after the wiring, not before. Its unit and render tests came first.
- **Fix 1, Browse (tests first):** "Know a paid program that's missing? Send its flyer." moved from under the list to a slim line right under the `/programs` intro. Same teal-green outline, hover glow via `.lift` (the house hover for secondary buttons; glow only under Reduce Motion), 44 px minimum (was 52), wraps on phones, no sideways scroll at 390. Its own small Suspense slot still reads the participant off switch at request time.
- **Fix 2, Meet the creator (tests first):** the title under the name reads exactly "AI Practitioner & Reentry Technologist". The bio sentence ("…is an AI practitioner and reentry technologist.") is prose and was left as is.
- **Red first:** new unit tests 2b (title), 8b (slim link classes) and 8c (placed between the intro and the list) failed, then passed.
- **Existing tests changed (Lance approved only these; reasons dated in each file):**
  - `e2e/flyer-participants.spec.ts`: the "flyer link sits under the list" test pinned the old spot. It now checks the link sits just under the intro and above the first card, at 44 to 51 px tall, with `.lift`. The 390 test gained one line: the link sits above the first card.
  - `e2e/round-3.spec.ts`: the creator layout test looked up the old title text; it now looks up the new one.
  - `src/lib/__tests__/creatorView.test.ts`: the old title line left the word-for-word copy list (test 2b checks the new title exactly).
- **Checks:** tsc and lint clean, 2,169 unit tests pass, build clean. Local production build (port 3107, stopped by PID): `flyer-participants`, `round-3`, `creator`, `programs-layout`, `u43-frame`, `flyer-sample-tray`, `flyer-drop`, `r2-bugs`, `r3-polish`, `bottom-nav`, `smoke`, `states`: 117 passed, 2 skipped (opt-in).
- **PR #91** is open (tray + Browse line + creator title). GitHub checks pass (Vercel, Vercel Preview Comments).
- **Full preview smoke** from this checkout (f71070b) on the `a-flyer-samples` preview, `SMOKE_REQUIRE_ARI=1`, 2 workers, network checked first: **479 passed, 0 failed, 3 skipped** (the opt-in specs). No retests were needed. Not merged; waiting for "ship it".

## Ship: PR #91 merged (Dec 11)
- **Lance checked the PR #91 preview (passed) and said "ship it".** The branch wasn't behind main. PR #91 was merged with a merge commit, **762dee3**, and production deployed (Vercel: success). Production serves the new creator title and the sample flyer files.
- **Production smoke** from a clean checkout of origin/main (branch `a-log-91` at 762dee3, the tray spec included) on https://reroutenav.com, `SMOKE_REQUIRE_ARI=1`, 2 workers, network checked first: **479 passed, 0 failed, 3 skipped** (the opt-in specs). No retests were needed.
- **Tagged:** `demo-safe-2026-12-11a` on 762dee3; only the tag was pushed. No rollback.

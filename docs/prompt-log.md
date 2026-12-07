# Prompt Log — Reroute

Milestone entries: what was asked, what was done, and what was verified. New entries go at the bottom of this file.

Earlier entries (S1 through C1, Weeks 10–12; 35 entries, 1,037 lines) moved unchanged to [docs/logs/prompt-log-2026-w10-w12.md](logs/prompt-log-2026-w10-w12.md). All older log files live in [docs/logs/](logs/).

## Data fill: Path Builder numbers for every sample program (Fri Dec 4, 2026, W12)

**Goal:** Every sample program gets fictional projection inputs, so the Path Builder chart draws real lines. Patterns from real LA reentry flyers were used for shape only; no real organization names.

**Decisions:**
- **Log housekeeping:** all entries (S1 through C1, 35 entries) moved unchanged to `docs/logs/prompt-log-2026-w10-w12.md`; this file keeps a short header. First split: 991 lines, sha256 identical. After merging main (#22, C1), the archive was rebuilt from main's log plus the projection-core production line: 1,037 lines, 0 lost.
- **15 existing programs** got: pathType, format, durationDays, hours (per week or total), firstPayAfterDays, wage after (low/high), hoursAfterPerWeek, yearlyGrowthBps, requirementTags, 2–4 "what you do" bullets, rules, and a credential where it fits. 9 of 19 are VERIFIED (verifiedAt Dec 4).
- **4 new fictional programs**, inserted if missing:
  - Peer Support Specialist Scholarship (TRAINING; renamed from "Pathway Counselor Certificate" with Lance's OK, a rename and not a spec change)
  - Overnight Resident Aide (JOB, nights)
  - Studio Assistant (Part-Time) (JOB)
  - Block Builders Stipend (PAID_PROGRAM, first pay on day 35)
  - Each has at least 3 approved, matured known answers, 27 reports in all.
- **Stops:** 17 existing sample reports got `leftEarlyMonth`/`jobEndedMonth`. "Left early" only on no-job reports within the program length; "job ended" only on job reports. Report groups were split in place, so ids, exit dates and every X of Y stay the same.
- **Demo trio:** CashOut Crew, Overnight Resident Aide, Peer Support Specialist Scholarship.
  - `summarizePaths` gives three different winners: most today CashOut ($3,802), most over Year 1 the aide ($41,714), most at Year 5 Peer Support ($4,806).
- **`planFill`** (tests first, 9 red → green): writes only columns that are null or an empty list; 0 and "" are kept. VERIFIED is set only while the row is UNVERIFIED with no verifiedAt. `updatedAt` bumps were accepted by Lance.
- **`prisma/fill-projection.ts`:**
  - Dry run by default; `--apply` re-plans and writes in one transaction (30 s timeout).
  - Writes only sample rows, only empty columns, and skips a report whose job answer changed. New rows use `createMany` + `skipDuplicates`. No deletes.
- **Test changes (Lance approved each as a spec change):**
  1. seedData test 1: 15 → 19 programs. Reason: 4 new programs.
  2. seedData test 1b: added the 4 new outcomes (7 of 8, 6 of 7, 3 of 4, 3 of 5). Reason: same.
  3. seedData test 3: formatPay count 15 → 19. Reason: same.
  4. P2 test 6: "original 10" = all minus P2 minus the 4 new. Reason: the old definition counted the new programs as original.
  5. toProgramDetail test 12: the new 4 show Dec 4. Reason: added and confirmed Dec 4.
  - Rename (not a spec change): `prog-pathway-counselor` → `prog-peer-support` in DEMO_TRIO and 5 test references. Report ids keep `rep-counselor-NN`.
- **My own new test:** the denylist entry "conservation corps" was narrowed to the real "Los Angeles / LA Conservation Corps"; it had matched our fictional "Ridgeline Conservation Corps".

**Verified (automated):**
- New tests: 26 (17 seed and projection checks, 9 planFill). Red: 21 failing, 5 passing on the old data. Green after the data went in.
- Dry run (Lance reviewed at STOP 2): 15 programs to fill, 17 reports given a stop, 4 programs and 27 reports to insert. After the rename, a fresh dry run differed in exactly one line (the new program's id and name).
- `--apply`: "Applied: 15 programs filled, 17 reports given a stop, 4 programs and 27 reports inserted."
- Second dry run: 0 to fill, 0 to insert.
- Read-only checks:
  - The demo trio from live rows matches the seed data month for month and stop for stop, with the same three winners.
  - All 19 programs' projection columns and all 21 stop reports match the seed values.
  - `prog-pathway-counselor` doesn't exist; all 9 `rep-counselor-*` reports point at `prog-peer-support`.
  - 19 active sample programs, all with a path type; 9 VERIFIED.
  - Live /programs shows the 4 new programs and no E2E or TEST rows.
- Reviewer subagent: 1 high, 4 medium, 4 low.
  - Fixed:
    - The log split would have conflicted with main (#22) and could drop 46 lines; main merged, archive rebuilt.
    - Missing log entry (this one).
    - Rename-vs-apply order: confirmed read-only.
    - DB values vs seed: compared read-only, all equal.
    - Transaction timeout.
  - Open: see Known limitations.
- After merging main: vitest 558 passing (37 files) · tsc · lint · build OK · local smoke 8 passed, 1 skipped (N6)
- Smoke on preview (SMOKE_REQUIRE_ARI=1): passed, 8 passed, 1 skipped (N6). Navigator prompt (2.1 s); program-card (4.2 / 0.7 / 1.7 s); demo path (5.6 s); Share (0.9 s); answers kept (2.1 s); signed-in Ari's take (11.5 s)
- Smoke on production (SMOKE_REQUIRE_ARI=1, https://reroutenav.com): 8 passed, 1 skipped (N6); signed-in Ari's take (12.0 s), merge de4c570.

**Verified (Lance):**

**Known limitations:**
- **`npx prisma db seed` is now more dangerous.** It upserts all 19 programs and would overwrite projection columns and verification, set stop months, and un-retire any sample program retired with the C1 flow. Never run it against production. Lance's call: a small follow-up after P4 makes seed.ts refuse a non-empty database.
- Three `rules` lines describe pay conditions while `conditionsStatus` stays "unknown": Harbor (milestone skills check), Sparks (module passes) and Culinary (paid at week 4 and at graduation). Culinary's two lump payments are also spread evenly by the projection. Lance's call: log only; revisit when `rules` shows in the UI.
- Chair Ready's in-program months are unknown (pay not specified), so it has no Year 1 total. Next Level Tech, Sparks and Print & Sign stay hidden until their reports mature.
- The real-name check is a denylist over the main text fields. "Riverbend Recovery Institute" is fictional but close to real treatment-center names; a manual check is worth it.
- Report ids for the renamed program keep `rep-counselor-NN`.

**Commits:** see `git log main..data-fill`.

## B: Path Builder chart on /compare (Fri Dec 4, 2026, W12)

**Prompt:** Show the picked 2–3 paths on `/compare` as a Path Builder chart: Year 1 month by month (~60% of the width), then Years 2, 3, 5; mid line plus low–high band per path, drawn left to right with Motion (respecting reduced motion); hollow-circle stop markers with count-only tooltips; unknown months as gaps (never $0); effort row plus end badge; "Most today / Most over Year 1 / Most at Year 5" summary with ties, no "best"; neutral colors; "Projection from sample data — not a promise"; sideways scroll on phones; visually hidden table. UI only: numbers stay in `lib/projection` (not touched). No changes to prisma, navigator files or the landing page.

**What was built:**
- Pure helpers, tests first (64 tests in `lib/pathChart/*`): month→x scale, axis max, runs and gaps, stop and effort and summary text, money format, label layout, tooltip state and placement, motion mode, "if hired" note.
- Hand-built SVG + Motion (no chart library): `PathChart` (client), `PathBuilder` (server), `PathSwatch` (color + shape), plus the hidden table.
- `loadComparison` runs `projectPath` / `summarizePaths` in its own `try` and passes each program's `pathType`. A projection failure shows a short note; the compare table and Ask Ari still work.
- Lance's decisions:
  - Unknown months are a hatched "Not enough info" column, never a line at $0.
  - Stops with unknown pay sit in a lane just below the $0 line.
  - Okabe-Ito colors, with darker orange and purple on light surfaces (stock orange was 2.25:1 on cards).
  - JOB paths say "if hired" in the chart labels, tooltip, effort row, summary row and hidden table.
- Review round 1 fixes:
  - A tap opens the tooltip (click sets, never toggles); a tap outside or Esc closes it.
  - The hidden table lists stop counts and the hidden reason.
- Review round 2 fixes:
  - The tooltip flips and clamps so it never clips.
  - Motion is gated on mount: reduced motion applies from first paint, with no hydration mismatch.
- Retired paths can't reach `/compare`. `PUBLIC_PROGRAM_WHERE` is `{ status: "active" }`, covered by the existing "a retired id never reaches the comparison" test. The hidden-path note text was left as is.
- Smoke checks the Path Builder heading, the projection label and the three per-path table sections on `/compare`.
- Merged origin/main after PR #21 (projection core) and PR #23 (data fill).
- Lance's preview visual review (demo trio), 4 fixes, tests first:
  - `niceMax` uses finer steps (1, 1.5, 2, 2.5, 3, 4, 5, 6, 7.5, 10 × 10ⁿ), so the max sits just above the data. The demo trio's axis max went from $10,000 to $6,000. Two existing `niceMax` expectations changed with Lance's OK, because the step list is his new spec. The reason is logged in the test.
  - End labels wrap to 3 lines before cutting ("Peer Support Specialist Scholarship" now fits).
  - JOB paths show "Ongoing" instead of "Length not specified".
  - Hours per week are whole numbers ("23 hrs/week", not "23.1").

**Review notes (two fresh reviewers, no high flags; all mediums fixed):**
- Low, open: the axis dollar labels are scale ticks derived in the UI, not data. Whole-dollar rounding may differ from `formatPay`.
- Low, open: weeks can still show one decimal (the projection rounds `durationDays / 7` to one place). Only hours were asked to be whole.
- Low, open: without JavaScript, devices that allow motion see a blank chart (reduced-motion devices see it).
- Low, open:
  - A sideways swipe that starts outside a marker closes the tooltip.
  - Moving focus between markers flashes the tooltip.
  - Separate known runs draw at the same time.
  - The line has no non-color cue apart from the end-label shape.

**Verified (automated):**
- vitest: 627 tests across 42 files, all pass
- `npx tsc --noEmit`: clean
- `npm run lint`: clean
- `npm run build`: passes, `/compare` is partially prerendered (◐), `/` still static
- Smoke local (`npm start`, localhost:3000): 8 passed
- Playwright on temporary fixture pages (deleted, not committed):
  - Desktop, phone and dark.
  - Keyboard focus opens the tooltip; Esc closes it.
  - Real touch: a tap opens it, a tap outside closes it.
  - Tooltips at Month 1, Month 6 and Year 5 near the top stay inside the chart.
  - `emulateMedia({ reducedMotion: "reduce" })`: the chart shows before hydration, with no animation and no hydration warnings.
  - No preference: the chart is hidden until mount, then animates, with no hydration warnings.
- Local `/compare` with the filled sample data (CashOut, Gold Coast, Big Rig): renders with 6 stop markers and no console errors.
- Local `/compare` with the demo trio (CashOut, Night Aide, Peer Support) after the polish: $6,000 axis, full names, "40 hrs/week · Ongoing · Heavy", "23 hrs/week · 26 weeks · Medium", no console errors.
- Smoke on preview (SMOKE_REQUIRE_ARI=1): passed, 8/8 including Ari's take (10.3 s), after the polish
- Smoke on production (SMOKE_REQUIRE_ARI=1, https://reroutenav.com): 8/8 including Ari's take (10.9 s), merge 916513c.
- Preview `/compare` with the demo trio: matches local, 0 console errors

**Verified (Lance):**

## P4: 6 more programs with real job titles (Fri Dec 4, 2026, W12)

**Goal:** Add 6 fictional-org programs with real job titles, each with projection inputs and enough approved reports to show on the Path Builder chart, without changing the demo trio.

**Decisions:**
- **6 PAID_PROGRAM programs** (fictional orgs), each a different shape:
  - AOD Counselor Training: 182 days, $1,500/month, 3 of 6.
  - Harm Reduction Specialist Training: 14 days, $800 total, 2 of 5.
  - Case Management Internship: 105 days, $19/hr, 20 hrs/wk, 3 of 5.
  - Community Navigator Fellowship: 365 days, $2,200/month, 4 of 6.
  - Youth Mentor / Credible Messenger Training: 84 days, $21/hr, 12 hrs/wk (part-time), 3 of 5.
  - EV Charger Technician Apprenticeship: 126 days, $22/hr, then $34–$40/hr (the highest after-wage of all 25 programs), 4 of 6.
  - 3 of 6 are VERIFIED (12 of 25 overall). Confirmed Dec 4.
- **33 reports**, all approved and matured. Each program mixes hired, no job yet, and left early; Case Management also has one "job ended". One report, one stop.
- **Demo trio pinned:** a new test pins every month's low, mid and high for CashOut, the aide and Peer Support at the demo date. Unchanged.
- **Denylist:** added Loyola, ACE Alliance, East LA College / East Los Angeles College, LA City College / Los Angeles City College, Anti-Recidivism Coalition, and Harbor Light / Harborlight.
- **Org rename (Lance's OK, Dec 5):** "Harborlight Wellness Academy" (AOD Counselor Training) → "Crescent Valley Counseling Institute", because it was too close to the Salvation Army's "Harbor Light" recovery centers. Test first: with "harborlight" in the denylist, the name check failed on `prog-aod-counselor`, then passed after the rename. Live row updated with one statement Lance approved: `UPDATE "Program" SET "orgName" = 'Crescent Valley Counseling Institute' WHERE "id" = 'prog-aod-counselor' AND "orgName" = 'Harborlight Wellness Academy' AND "isSample" = true` → 1 row.
- **`fill-projection.ts`:** P4 is added to the insert-if-missing list; the fill rules are unchanged.
- **Count-test changes (Lance approved each as a spec change):**
  1. projectionSeed test 1: 19 → 25 programs. Reason: 6 P4 programs.
  2. seedData test 1: 19 → 25 unique, active programs. Reason: same.
  3. seedData test 1b: added the 6 P4 outcomes (3 of 6, 2 of 5, 3 of 5, 4 of 6, 3 of 5, 4 of 6). Reason: same.
  4. seedData test 3: formatPay count 19 → 25. Reason: same; Chair Ready is still the only "Not specified".
  5. P2 test 6: "original 10" now also excludes P4. Reason: otherwise the P4 programs would count as original.
  6. toProgramDetail test 12: P4 programs show "Dec 4, 2026". Reason: they were added and confirmed Dec 4.

**Verified (automated):**
- Tests first: 8 new P4 test cases red → green; the pinned-trio (3) and denylist tests passed before and after.
- Dry run (Lance reviewed): 0 to fill; 6 programs and 33 reports to insert.
- `--apply`: "Applied: 0 programs filled, 0 reports given a stop, 6 programs and 33 reports inserted."
- Second dry run: 0/0.
- Read-only checks:
  - All 25 programs' projection columns and all 28 stop reports match the seed.
  - The 6 P4 programs and 33 reports are live, with no field differences.
  - The demo trio projected from live rows equals the pinned numbers.
  - 25 active sample programs. Live /programs shows all 6 new programs.
- Org rename, read-only check: the row shows the new org name with `name`, `isSample` and `updatedAt` unchanged; 0 rows contain Harborlight / Harbor Light; live /programs shows "Crescent Valley Counseling Institute" and no "Harborlight".
- Merged origin/main (#24, Path Builder chart). Then: vitest 650 passing (42 files) · tsc · lint · build OK · local smoke 8 passed, 1 skipped (N6).
- Reviewer subagent: 0 high, 1 medium (this entry), 3 low (below). It also confirmed the chart helpers handle the new shapes (a month-15 stop, a 365-day and a 14-day program).
- Smoke on preview (SMOKE_REQUIRE_ARI=1): passed, 8 passed, 1 skipped (N6). Navigator prompt (1.9 s); program-card (3.3 / 1.0 / 0.8 s); demo path (5.4 s); Share (0.7 s); answers kept (1.7 s); signed-in Ari's take (9.7 s)
- Merged origin/main (#25, C2) before shipping; prompt-log conflict resolved by keeping both entries. Rerun: vitest 665 passing (43 files) · tsc · lint · build OK · local smoke 8 passed, 1 skipped · smoke on preview (SMOKE_REQUIRE_ARI=1): 8 passed, 1 skipped; signed-in Ari's take (10.5 s)
- Smoke on production (SMOKE_REQUIRE_ARI=1, https://reroutenav.com): 8 passed, 1 skipped (N6); signed-in Ari's take (10.3 s), merge 047524e.

**Verified (Lance):**

**Known limitations:**
- `npx prisma db seed` now upserts all 25 programs, including the 6 live P4 rows. The guard is the planned small follow-up.
- Community Navigator's "no job yet" stop lands at month 15, between chart points 12 and 24. The chart places it on the 12→24 line, as it already does for the demo trio.
- EV Charger out-earns the aide over Year 1 if both are compared. The demo trio's winners are unaffected (pinned).
- Some fictional org names are common or close to real ones ("Sunline", "Open Door", "Second Wind"). The denylist can't catch near-matches; a quick manual look is worth it.
- If a non-sample program ever had a P4 id, the fill script would skip the program but could still insert P4 reports for it. Very unlikely, since program ids are random cuids, and the dry run showed all 6 as new.

**Commits:** see `git log main..p4-data-batch`.

## C2: App shell + polish (Fri Dec 4, 2026, W12)

**Goal:** A sidebar for app pages (not the landing page), plus a light polish pass on Browse, program detail and Admin.

**Built:**
- Sidebar on every page except `/`: Browse · Compare · Ask Ari · Sample routes · Admin (admins only). Ask Ari and Compare both open the example comparison, since Ari lives inside Compare. Desktop: collapsible, remembered per browser (localStorage in try/catch; if storage is blocked it still toggles for that visit), sticky so the toggle stays in view. Phone: a Menu button opens a slide-over with a backdrop; Escape, a link tap, or navigating closes it; Tab stays inside it; focus returns to the button.
- The sidebar toggle has a fixed accessible name, "Sidebar", and `aria-expanded` carries the open/closed state, so screen readers no longer hear "Close sidebar, expanded".
- The shell is a presentational `ShellFrame` rendered inside `<Suspense>` with the same frame as its fallback (`usePathname` needs Suspense on dynamic routes), so `/` and `/routes` stay static (○).
- Admin link visibility is display-only (Clerk's browser-side `publicMetadata` through `isNavigator`); `/navigator` and its actions still check the role on the server.
- `EXAMPLE_COMPARE_HREF` now points at the demo trio (prog-cashout-crew, prog-night-aide, prog-peer-support). No smoke selector depended on it.
- Polish: one shared `PageShell` (width, padding, spacing) for Browse, program detail and Admin; Admin row buttons one height (h-10); consistent hover/focus states on the sidebar. No new colors that mean good/bad.
- Page-enter is CSS (`.page-enter` in `globals.css`), not the Motion library. Reason: Motion put `opacity: 0` and an 8 px offset into the server HTML, so the page stayed invisible until JavaScript loaded, and Reduce Motion users still got the offset. CSS fades and slides over 250 ms (DURATION.base, EASE_OUT); under Reduce Motion it only fades. Lance approved.
- New pure logic in `src/lib/appShell.ts`: `showShell`, `navItems`, `activeKey`, `readSidebarState`, `writeSidebarState`.

**Test changes:** none to existing tests. `appShell.test.ts` is new. Its "My routes" assertions were my own, changed on Lance's instruction (the disabled "My routes" item became a live "Sample routes" link to /routes). The changed assertions: the label list, the Admin-last list, "every item is a live link and Sample routes points at /routes" (replacing "My routes is a placeholder"), `/routes` active, and `/routesx` not active. They failed first (4 red), then went green.

**Verified (automated):**
- New unit tests: 15 (`appShell`), red against stubs first, then green
- vitest: 642 passing (43 files) · tsc: clean · lint: clean · build: OK, `/` and `/routes` static
- Merged origin/main (#24 Path Builder). `globals.css` conflicted (both sides added CSS); kept both and checked no line of Lane B's was lost.
- Local smoke (3002): 8 passed, 1 skipped (N6)
- Browser checks, local production build (Playwright, throwaway spec, not committed):
  - Landing has no sidebar; sidebar items, `aria-current`, collapse persists across reload, toggle works with storage blocked, toggle name is "Sidebar" and `aria-expanded` flips
  - Phone menu opens, Escape closes and returns focus, link tap closes, Tab and Shift+Tab stay inside
  - Admin link only for the admin, and highlights on /navigator
  - Real chart on /compare (demo trio) at 390 px: box 324 px, content 780 px, scrolled 300 px sideways, page does not overflow sideways, keyboard-focusable. At 1200 px it fits beside the open sidebar.
  - Reduce Motion: no slide (transform stays none)
  - "Sign in" shows in the top bar at 390 and 1200 px
- Before/after screenshots at 390 and 1200 px (landing, browse, detail, compare, routes, admin): /tmp/c2-shots/before and /after, plus chart-390-viewport.png
- Reviewer subagent (task text verbatim): no high. 2 mediums fixed (Tab not trapped in the phone menu; toggle far below the fold on long pages). 1 medium (chart scroll unverified) verified above. 1 medium (this log entry) is this entry. Lows below.
- Smoke on preview (SMOKE_REQUIRE_ARI=1): 8 passed, 1 skipped (N6); signed-in Ari's take (10.6 s)
- Smoke on production (SMOKE_REQUIRE_ARI=1, https://reroutenav.com): 8 passed, 1 skipped (N6); signed-in Ari's take (11.1 s), merge 729ba76.

**Verified (Lance):**

**Review flags (open, low):**
- First paint shows the sidebar open for someone who closed it, then it snaps to the narrow width (server can't read localStorage).
- Compare and Ask Ari share one link, so Ask Ari never shows as the active item.
- `/navigator/programs/new`, `/navigator/programs/[id]/edit`, `/compare`, `/routes` and `/sign-in` keep their own `<main>` (no PageShell), so they get no page-enter animation.
- `e2e/ari-signed-in.spec.ts` still uses the old trio URL. It isn't a selector dependency, but it no longer matches the site's example link.

**Known limitations:**
- Not tried: a frontend-design skill (none installed) and Claude in Chrome (not available here); Lance checks the preview in Chrome.
- Sample routes is reachable from the sidebar and the landing page and Compare links; the header's "Routes" link no longer exists on app pages.

## C3: Vercel bypass scoped to the preview host (Sat Dec 5, 2026, W12)

**Goal:** Playwright sent the Vercel bypass secret as a header on every request to every host, including Clerk's. Send it only to the preview host.

**Built:**
- Pure logic in `src/lib/previewBypass.ts`: `needsBypass` (https `*.vercel.app` only), `cookiesFromSetCookie` (every cookie pinned to the preview host, any Domain attribute ignored), `bypassOutcome` (cookie / unprotected / failed).
- `e2e/global.setup.ts`: for a preview, one Node request to the preview host with the secret and `x-vercel-set-bypass-cookie: true`. Vercel answers with a cookie, which is saved as a Playwright `storageState` file under git-ignored `node_modules/.cache/`. It logs host names only. A rejected secret fails setup with the status code and never prints the secret. An unprotected preview writes an empty state and passes.
- `playwright.config.ts`: `extraHTTPHeaders` removed; `storageState` is set only for previews. Local and production runs no longer send the secret anywhere (the old config also sent it to production).
- Deviation from the "e.g. route handler" suggestion: a route handler wouldn't cover `browser.newContext()` (N6 makes its own contexts), so the host-scoped cookie is used instead.

**Test changes (Lance approved each; same assertions, same text):**
- `navigator-crud.spec.ts` 70–71, test plumbing: the manual contexts took `extraHTTPHeaders` from the config, which is now empty, and `browser.newContext()` doesn't inherit `storageState`. They now pass `{ baseURL, storageState }`.
- Line 140 and line 152, selector, cause (a): hidden `<Activity>` copy of the previous page. Added `.filter({ visible: true })`.
- Lines 170 and 171, selector, cause (b): the heading name matched by substring, and the Path Builder's "… : where people stopped" `h3` matched too. Added `exact: true`.
- Reason for 140–171: N6 hadn't run since C1, and C2/#24 (Path Builder, shell) introduced these. They aren't caused by C3. Claude in Chrome diagnosed the Activity cause on reroutenav.com at Lance's request.

**Verified (automated):**
- New unit tests: 19 (`previewBypass`), red first (14 against a missing module, 5 against a stub), then green
- vitest: 684 passing (44 files, after merging origin/main with P4) · tsc: clean · lint: clean · build: OK
- Local smoke (3002): 8 passed, 1 skipped (N6; no bypass step ran locally)
- Request log on a protected preview, by host (names and counts only):
  - preview host: 72 requests, bypass header on 0, bypass cookie on 53
  - `*.clerk.accounts.dev`: 26 requests; `*.client.protect.clerk.com`: 9; `cdn.protect.clerk.com`: 1; `img.clerk.com`: 1; `vercel.live`: 6. Header on 0 and cookie on 0 for all of them.
  - Setup log: `secret sent to <preview host> only; 1 cookie(s) scoped to <preview host>`
- Wrong dummy secret: setup fails with "answered 302 with 1 cookie(s)", with no secret printed
- N6 on the preview (E2E_NAVIGATOR=1): 1 passed (38.7 s), cleanup OK
- Smoke on preview (SMOKE_REQUIRE_ARI=1): 8 passed, 1 skipped (N6); signed-in Ari's take (9.8 s)
- Post-merge (origin/main with B #27 and A #29 merged in; prompt-log conflicts kept all entries): vitest 815 passing (48 files), tsc clean, lint clean, build OK. Preview smoke (SMOKE_REQUIRE_ARI=1) on the new head: 8 passed, 1 skipped (N6); signed-in Ari's take (9.6 s), with a fresh smoke user. N6 not rerun (shared database).
- Unexplained: local smoke run 1 (3002, after merging B) failed at `ari-signed-in.spec.ts:35`, the `toHaveText(ARI)` check. It printed `toHaveText(expected)` with no `not`, so it wasn't line 33; the heading was therefore not "Ari's take". Answer on whether a backup answer causes that: yes. That line expects the level-3 heading to read "Ari's take", and a backup answer shows "Backup answer (Ari is unavailable right now)" whatever the backup reason (e.g. too_many_sentences). I didn't save the trace, so the reason is unknown, and the cause is unconfirmed. The next two local runs passed, then the shared smoke user hit its daily limit. Two later preview failures were not Ari: the over-limit user, then a Clerk email that didn't exist.
- Smoke on production (SMOKE_REQUIRE_ARI=1, https://reroutenav.com): 8 passed, 1 skipped (N6); signed-in Ari's take (9.5 s), merge 1b37850.
- Reviewer subagent (task text verbatim): 1 high (N6 context plumbing, fixed above); 1 medium (unprotected preview would fail setup, fixed with tests); 2 mediums logged below.

**Verified (Lance):**

**Known limitations:**
- A protected preview on a custom (non-`vercel.app`) domain isn't covered.
- The bypass cookie can appear in Playwright traces under git-ignored `test-results/`, as the old header did. Don't share those artifacts.
- The "secret unset" branch of setup is untested (`dotenv` reloads it from `.env`, so it couldn't be unset in a test).
- Setup relies on Vercel answering the bypass request with a 307 and Set-Cookie.
- Not reproduced: the old behavior (header to Clerk hosts); that would deliberately send the secret to them.
- Earlier failed N6 runs left three "E2E –" programs (Lance is retiring them by hand). The last run's cleanup was clean.
- A backup answer fails ari-signed-in.spec.ts:35, and Ari fell back twice today (local run 1, and A's first production run after #29), so the signed-in smoke can fail on a backup. Follow-up for Lane B.
- Smoke users share one daily Ari limit per user across all lanes; give each lane its own user.

## Seed guard: `prisma db seed` refuses a non-empty database (Sat Dec 5, 2026, W12)

**Goal:** Stop `npx prisma db seed` from ever overwriting the shared production database. It used to upsert every sample program and report, which would overwrite navigator edits, projection data and verification, and un-retire retired programs.

**Decisions (Lance: defaults OK):**
- **Any Program row counts** (sample or not, active or retired). If the count is 1 or more, seeding refuses and writes nothing.
- **No override flag.** Every environment shares one database, so there's no legitimate non-empty case.
- **Insert-only:** `createMany({ skipDuplicates: true })` (INSERT … ON CONFLICT DO NOTHING) replaces `upsert`. Even if the guard were bypassed, seeding could never overwrite or delete a row.
- **`runSeed(deps, programs, reports)`** in `src/lib/seedGuard.ts` (database access injected, so it's testable):
  - Count first. 1 or more → refuse with a message naming the count and pointing to `prisma/fill-projection.ts`.
  - A count that errors, or isn't a whole number of 0 or more → refuse ("couldn't check").
  - 0 → insert programs, then reports. A failed program insert stops before any report.
- **`prisma/seed.ts`** is a thin wrapper: the count and inserts run in one transaction (30 s timeout), and a refusal prints the message and exits with code 1.
- This replaces the older warnings ("never run `prisma db seed` against production") in the Data fill and P4 entries: the script itself now refuses.

**Verified (automated):**
- Tests first: 12 red (stub) → green.
- vitest: 677 passing (44 files) · tsc: clean · lint: clean · build: OK · local smoke: 8 passed, 1 skipped (N6)
- **Real run against the shared database (Lance OK'd it, once):** `npx prisma db seed --config prisma7.config.ts` → "Refusing to seed: the database already has 38 programs. …", exit code 1.
  - Read-only before and after: programs 38, reports 191, latest program `updatedAt` 2026-12-05T21:54:29.873Z, latest report `createdAt` 21:54:16.492Z and `reviewedAt` 21:54:18.957Z, all identical. Nothing was written.
- Reviewer subagent: 0 high, 0 medium, 4 low.
  - Fixed: the comment in `seed.ts` said "nothing can slip in between the check and the writes"; it now says what the transaction does and doesn't guarantee.
  - Logged: see Known limitations, plus this entry (the missing log entry).
- Merged origin/main (#27, B Ari long view); prompt-log conflict resolved by keeping all entries. Rerun: vitest 796 passing (47 files) · tsc · lint · build OK · local smoke 8 passed, 1 skipped (N6)
- Smoke on preview (SMOKE_REQUIRE_ARI=1): passed, 8 passed, 1 skipped (N6). Navigator prompt (2.2 s); program-card (3.4 / 0.6 / 0.8 s); demo path (4.7 s); Share (1.7 s); answers kept (2.0 s); signed-in Ari's take (11.3 s)
- Smoke on production run 1 (merge 347cafa): 7 passed, 1 failed, 1 skipped; the signed-in spec got the backup answer (18.6 s). Vercel logs: [ari] backup answer: too_many_sentences at 2:51 PM PT. Run 2: 8 passed, 1 skipped; Ari's take 11.4 s.

**Verified (Lance):**

**Known limitations:**
- **The count doesn't lock the table.** On an empty database, a program created mid-seed would end up next to the sample rows; nothing is ever overwritten. This can't happen on the shared database, which isn't empty and never hard-deletes. A table lock or serializable isolation would make it airtight.
- **The `seed.ts` wiring has no automated test** (one transaction, `skipDuplicates`, exit code). The refusal path was exercised for real; the empty-database path has only been type-checked.
- **`skipDuplicates` also skips other unique conflicts** (e.g. two seed reports with the same program and reporter). On an empty database such a row would be dropped silently. The seed data has none today.
- **The shared database holds 38 programs**: 25 active sample programs, 12 retired E2E programs and 1 retired TEST program (read-only grouped count, Dec 5). The 21:54 UTC writes match Lane C's N6 run on the C3 preview (E2E program created 21:54:00Z, report rejected 21:54:18Z), not this branch.

**Commits:** d29270c (runSeed + 12 tests), a36823c (seed.ts rewired), c6d9d42 (comment fix), plus this log commit ("Log seed guard").

## B: Ari long view on /compare (Sat Dec 5, 2026, W12)

**Prompt:** On /compare, Ari first asks 2–3 tap questions, then explains the Path Builder's long view in plain words tailored to the answers: pay today, over Year 1 and at Year 5, where people tended to stop, and the effort. Code owns the facts; Ari gets only server-computed numbers plus the tap answers. Extend the number guard. Never pick, rank or use percentages. Keep the fallback for failures, signed-out visitors and the daily limit. Don't touch projection, prisma or the chart files.

**What was built:**
- **Tap questions** (`lib/ari/tapAnswers`), as Lance approved:
  - "Do you need money coming in this month?"
  - "Could you go a few months earning $0 while you train?"
  - "How many hours a week can you work?"
  - The answers are fixed values, re-parsed on the server; anything else counts as "not sure". Ari gets plain phrases only.
- **Long-view input** (`lib/ari/longViewInput`), built on the server from the projection:
  - today, Year 1 total and Year 5, in whole dollars
  - months at $0 in Year 1, and the first paid month
  - stops as "X of Y …, Month N"
  - effort, with "Ongoing" for JOB
  - "if hired" on JOB paths
  - summary-row lines ("Most today: CashOut Crew, $3,802/month")
- **New answer shape:** `{summary, paths[{id, longView, stops, effort}], tradeoff, questions}`.
  - The existing Ari tests (24 checker, 9 askAri, 6 fallback) were reshaped with identical cases and expected results, Lance OK. Reason: the answer shape changed, not the rules.
  - Old test 16's one-sentence rule now applies to `stops`.
- **Guard extended:**
  - Long-view amounts, stop counts, effort numbers and the picked hours range are allowed.
  - "Year 1/2/3/5" and "Month N" (data months only) are labels, not numbers.
  - A number after "$" must be a real dollar amount from the input. This closed a hole where a verification count of 0 let "$0" through.
  - Never-pick phrases are banned (better, worse, go with, I'd pick, the right one, you should go).
  - Hidden-path X of Y is checked in `stops` and `tradeoff` too.
- **Guard fixes after review 1 (Lance OK, tests first):**
  - "X of Y" must be a real pair (a shown outcome or a stop).
  - Each path's lines may use only that path's own dollar amounts. In the summary and trade-off, an amount must belong to a path named in the same sentence or be a summary-row amount.
  - Number words, including those above twenty ("forty thousand"), go through the same check.
  - The quick-cash prompt rule is back: if they need money soon, say which path pays soonest, as a fact, not a pick.
  - Also banned: "clear winner", "on top", "I'd suggest".
- **Guard change: "$0" (Lance OK, tests first).** "$0" counts for a named path only in "N months at $0" (N equals that path's months-at-$0 count) or "no $0 months" (only if that count is 0). "CashOut Crew pays $0 today" still fails. The prompt now says: for a path with 0 months at $0, say "pays from Month 1" and never write "$0" for it. **Reason:** live-ask round 2 had 2 of 6 fall back on true statements ("0 months at $0", "no $0 months" for paths that pay from Month 1).
- **Last guard round, review 2 mediums M1–M3 (Lance OK, tests first, 25 red then green):**
  - M1: "X out of Y", "X of the Y" and "X/Y" are pairs in both the real-pair check and the hidden-path check. Banned: "half", ratio wording ("1 in 3", "one in every three", "a third"), "you should take". Lance approved one exception, kept so old test 51 stays green: "X of the N paths/programs", where N is the number of paths compared, counts paths, not people.
  - M2: "$0" and "pays from Month 1" phrases are checked against the path they describe: the paths named in the phrase's clause, else the nearest path named before it, else every path named. **Lance's correction:** "no $0 months" uses the same clause rule (not every path in the sentence), so "Peer Support has 6 months at $0, while CashOut Crew has no $0 months." passes.
  - M3 (input fix): any unknown Year 1 month makes the months-at-$0 count and the first paid month null. Ari is sent "not enough info", and the guard rejects "no $0 months", "N months at $0" and "pays from Month 1" for that path. "Pays from Month 1" is also rejected for a path whose first paid month isn't Month 1.
  - The hidden-name check also matches the short name (trailing Fellowship/Program/Training/Academy/Apprenticeship dropped): "Next Level Tech shows 8 of 10 got a job." is rejected.
  - Prompt: never write "$0" when repeating their answers; any sentence that says "pays from Month 1" or "no $0 months" must name the paths it means.
- **Fallback:** restates each path's long view, stops and effort.
  - Answer-aware lines use the exact summary-row wording, e.g. "You said you need money coming in this month — Most today: CashOut Crew, $3,802/month."
  - Tested to pass the guard for every seed pair × every answer combination × both kinds.
- **Fixed during tests:** the first paid month no longer treats unknown months as unpaid.
- **Lance's call:** Ari's own "pays the most today" wording is kept, since it states the summary-row fact.
- **Merged origin/main** (C2 app shell, PR #25).

**Live asks (6 each round, demo trio, same answer mixes, real model through `askAri` + guard, no limit rows written):**
- Round 1 (before the review fixes): 6 of 6 passed, 4.9–6.9 s. Lance's side-by-side read found no wrong facts and no picks.
- Round 2 (after the review fixes): 4 of 6 passed. Asks 3 and 6 fell back with `misplaced_amount` on true "$0" phrases. Stopped and asked; Lance chose the guard change above.
- Round 3 (after the $0 change): 6 of 6 passed, 4.8–7.0 s. Paths with no unpaid months say "pays from Month 1"; Peer Support says "6 months at $0, first pays in Month 7".
- Round 4 (after M1–M3): 4 of 6 passed. STOPPED. Ask 2: "…a few months at $0 is okay…" (repeating the answer, $0 tied to no path). Ask 6: "Paths that pay from Month 1 fit…" (no path named). Lance chose the two prompt lines plus the M2 correction.
- Round 5 (final): 5 of 6 passed, 5.0–5.6 s. Ask 4 fell back with `too_many_sentences` (a 4-sentence trade-off), not a fact rule. Answers repeat back as "a few months without pay"; "pays from Month 1" sentences name CashOut Crew and Overnight Resident Aide.

**Review notes:**
- Review 1 (fresh reviewer, no high): mediums 1–4 fixed (above). Medium 5 ("$0" rejected for a path that pays in Month 1, then has $0 months: a needless fallback, not an unsafe pass) stays open.
- Review 2 (fresh reviewer, no high): M1–M3 fixed (above). M4, logged only: months, hours and counts are allowed across paths ("CashOut Crew pays from Month 7" passed). Only dollars are tied to their path.
- Targeted bypass check after M1–M3 (fresh subagent, about 120 sentences). The short hidden name and the "no $0 months" contrast were fixed (above). Logged as known limitations (Lance: no more bypass hunts on this PR):
  - Another path named first in the clause gets checked instead: "Peer Support, like CashOut Crew, pays from Month 1."; "CashOut Crew pays from Month 1, and so does Peer Support."
  - Rewordings outside the exact phrases: "pays from the first month", "earns from Month 1", "income starts in Month 1", "pays right away", "no months at $0", "zero $0 months", "pays $0 for the first 2 months" (wrong count), "no months without pay".
  - A hidden pair in the sentence after the name, or in a question.
  - Pair forms not read as pairs: "X out of the Y", "X of those/its Y", "Of the 9 people, 2…", "2 people out of 9", "8-of-10", unicode slashes.
  - Ratio and pick wording: "1 out of every 3", "one-third", "every third person", "you should probably take", "you'd want to take".
  - Vague references to the other path: "both paths", "the other fellowship".
  - True sentences still rejected (needless fallback): "and" doesn't split clauses ("CashOut Crew pays from Month 1 and Peer Support pays from Month 7."); a pronoun in a second shared sentence with no path named ("…today. It has no $0 months.").
- Lows, open (both reviews):
  - A summary-row amount can be pinned on the wrong path in the summary or trade-off.
  - More pick phrasings pass ("go for").
  - "Twice", "a dozen" skip the number check.
  - The prompt says "not enough reports yet" for paths that simply have no stops.
  - `12` is allowed everywhere.
  - In the fallback, "(if hired)" sits only after the Year 5 amount.
  - The fallback ignores the hours answer.
  - "What fits your answers" shows even with no taps.
  - The summary wording is duplicated from `summaryText.ts`.

**Verified (automated):**
- vitest: 761 tests across 46 files, all pass
- `npx tsc --noEmit`: clean
- `npm run lint`: clean
- `npm run build`: passes, `/compare` partially prerendered (◐)
- Smoke local (`npm start`, localhost:3000): 8 passed, 1 skipped, including signed-in Ari's take with the tap questions
- Smoke on preview (SMOKE_REQUIRE_ARI=1): passed, 8/8 including Ari's take (12.7 s), before the last guard round; rerun after it: passed, 8/8 including Ari's take (11.2 s)
- Smoke on production (SMOKE_REQUIRE_ARI=1, https://reroutenav.com): 8/8 including Ari's take (12.5 s), merge baddf98.

**Verified (Lance):**

**Known limitations:**
- Ari sometimes says 'a few months without pay' for Peer Support instead of '6 months at $0'. Post–Demo Day: a prompt line requiring the exact count for a path.

## Ari demo limit: raised daily limit for allowlisted accounts (Sat Dec 5, 2026, W12)

**Prompt:** Demo Day risk: Ari allows 10 asks per Pacific day per user, and the shared smoke user ran out mid-pipeline. Lance chose Option B: an allowlist of Clerk user ids in `ARI_RAISED_LIMIT_USER_IDS` (his admin account and one demo account, set in Vercel by Lance; ids never in chat or code). Raised limit 50, fixed in code. Smoke users' limit and the `canAskAri` test unchanged.

**What was built:**
- `src/lib/ari/ariDailyLimit.ts`: `ariDailyLimit({ userId, raisedIds })`. It returns 50 when the user id exactly matches an entry in the comma-separated list, otherwise 10. Entries are trimmed and empty ones skipped; missing or garbled config raises nobody. Both limits are constants in code.
- `askAriAction` passes the Clerk `auth()` user id and the env value to it. That limit goes to `canAskAri` and into the "used today's N answers" message. Signed-out visitors, counting, fail-closed and the quick summary are unchanged.

**Tests:**
- `ariDailyLimit.test.ts` (8), red against a stub first, then green. No existing test changed.
- Hand check, kept as a real test (Lance chose Option 1): `src/app/compare/__tests__/askAriLimit.test.ts` (8). It runs `askAriAction` with sign-in, the database and the model call all mocked (no rows, no Clerk, no model calls).
  - A listed user is live at 10 and 49 asks today and over the limit at 50, with the message showing 50.
  - A user who isn't listed is over the limit at 10.
  - With no allowlist set, nobody is raised.
  - Signed out stays quick, and a failed count still fails closed.
  - Checked it bites: with the old fixed limit put back in the action, tests 1 and 2 failed.

**Verified (automated):**
- vitest: 800 tests across 48 files, all pass
- `npx tsc --noEmit`: clean
- `npm run lint`: clean
- `npm run build`: passes
- Smoke local: 7 passed, 1 failed: "smoke user over today's limit" (about 10 smoke runs today on the long-view PR; the smoke user isn't on the allowlist, so its limit is still 10).
- Smoke was waiting on the Pacific midnight reset; rerun Sun Dec 6 after it, with the +smoke-b user:
  - Smoke local (SMOKE_REQUIRE_ARI=1): passed, 8/8 including Ari's take (8.7 s)
  - Smoke on preview (SMOKE_REQUIRE_ARI=1, PR #31): passed, 8/8 including Ari's take (13.0 s)
- Merged origin/main (#28 C3 preview bypass, #29 seed guard; clean, all log entries kept), then reran: vitest 831 tests across 50 files, tsc, lint and build all clean.
  - Smoke on preview after the merge (SMOKE_REQUIRE_ARI=1, +smoke-b, cookie bypass from #28): passed, 8/8 including Ari's take (12.0 s)
- Smoke on production (SMOKE_REQUIRE_ARI=1, +smoke-b, https://reroutenav.com): passed, 8/8 including Ari's take (10.2 s), merge be76432 (PR #31). `ARI_RAISED_LIMIT_USER_IDS` set in Vercel (Production + Preview) by Lance.
- Hand check (mocked `askAriAction`): passed, see Tests.

**Verified (Lance):**

**Known limitations:**
- User ids come from Clerk's Dev setup; if the Clerk Production switch happens, the allowlist must be redone.

## Session: Sat Dec 5, 2026 (W12): three merges, Ari limit built
Goal: ship B #27, A #29, C3 #28; start the Ari demo limit.
Shipped: #27 Ari long view (baddf98, prod 8/8) · #29 seed guard (347cafa, prod run 1 backup answer: too_many_sentences; run 2 8/8) · #28 C3 bypass (1b37850, prod 8/8).
Decisions locked: merge order B → A → C3 (no file overlap); Ari demo limit = allowlist of Clerk user ids, 50/day, constants in code; one smoke user per lane (C = +smoked); demo on a separate demo account.
What I changed (and why): moved Lane C to a new smoke user, because the Ari limit is per user and lanes were sharing one.
Verified: prod smoke after each merge; seed refusal on the real DB (38 programs, nothing written); the Ari limit with 16 tests, including a check that the old limit makes them fail.
Open: Ari fallbacks are too_many_sentences (2 today); Clerk Production switch timing vs. the allowlist.
Next: B smoke + PR after the midnight reset; A plans the fallback fix; C plans the About page.

## U15: Fewer Ari too_many_sentences fallbacks (Sat Dec 5, 2026, W12)

**Goal:** Cut Ari's `too_many_sentences` fallbacks (Vercel logs 2:51 PM Dec 5; also 1 of 6 in B's round 5) without loosening any fact check. Lance chose Step 0 + Option A from the plan (no retry, no trimming).

**Decisions:**
- **Step 0: field-level reason in the log.** `askAri` now logs `[ari] backup answer: too_many_sentences (paths[1].effort: 2 > 1)`: the field name and counts, never the text. It comes from a new `sentenceOverrun(raw)`. `checkAriAnswer`'s result is unchanged (`{ ok: false, reason: "too_many_sentences" }`), so no existing test changed. Every other reason logs exactly as before.
- **Option A: abbreviation-aware count, for the length limits only.**
  - A period after a.m., p.m., e.g., i.e., hrs., approx. or vs. doesn't end a sentence when the next word starts lowercase or with a digit. "10 p.m. to 6 a.m." is 1 sentence; "6 a.m. Then pay starts." is still 2.
  - The fact checks (amount placement, hidden outcomes, "$0" phrases) keep their own sentence splitting unchanged. Merging sentences there could widen the allowed amounts in a sentence, which would loosen a check.
- **Prompt line:** "Keep each field within its sentence limit. Write am, pm and hrs without periods."
- Not touched: `src/app/compare/actions.ts`, `ariDailyLimit` (Lane B's open branch).

**Verified (automated):**
- Tests first: 18 new, 15 red → 18 green. The 3 that passed before and after are guards: a real 3-sentence summary and a real 2-sentence stops line are still rejected, and other reasons log as before. Test 2 ("…ending in the a.m. on most days") failed before the change, which confirmed the false positive.
- No existing test changed.
- vitest: 833 passing (49 files) · tsc: clean · lint: clean · build: OK · local smoke: 8 passed, 1 skipped (N6); Ari's take 7.9 s
- **6 live asks** (demo trio, B's round-5 answer sets, real model through `askAri` + guard, no limit rows): **6 of 6 passed**, 4.4–5.0 s. B's round 5 on the same sets: 5 of 6, with ask 4 falling back on `too_many_sentences`.
  - No answer used a period abbreviation, so the new counter changed no verdict in this round. Some fields used their full sentence limit.
- Merged origin/main (#31, B's ari-demo-limit); the prompt-log conflict was resolved by keeping every entry (rebuilt from main's log plus this branch's three additions; 0 lines lost on either side). Rerun: vitest 849 passing (51 files) · tsc · lint · build OK · local smoke (Lane A smoke user from .env) 8 passed, 1 skipped (N6); Ari's take 7.9 s
- Smoke on preview (SMOKE_REQUIRE_ARI=1, PR #32, before round 2): passed, 8 passed, 1 skipped (N6). Navigator prompt (2.3 s); program-card (2.9 / 0.6 / 0.8 s); demo path (5.4 s); Share (1.0 s); answers kept (2.1 s); signed-in Ari's take (10.3 s)

**Round 2 (review of PR #32; Lance chose Option 1 + both lows):**
- **Why:** the reviewer found a medium-high flag. `countSentences` no longer cut at "p.m.", but the hidden-outcome check still did, so "Next Level Tech has classes in the p.m. and 8 of 10 got a job." put the hidden name and the borrowed pair in different pieces. Before U15, the length limit had been rejecting the two-sentence form of that (counted as 3 sentences); U15 removed that backstop. The one-sentence form already leaked on main.
- **Hidden-outcome check (summary and tradeoff)** now keeps pieces together across a listed abbreviation unless a capital follows. Its pieces only get bigger than before, so the check only gets stricter. It is slightly stricter than the length counter (which continues only before lowercase), because Lance's row 2 ("…in the p.m. 8 of 10 got a job…") must be rejected while Low 2 makes "6 p.m. 2 of 11 left early." two sentences for the length limit. Amount placement keeps the old split (bigger pieces would loosen it).
- **The hidden-outcome check now runs before the length limits**, so a leak is reported as `hidden_outcome`, not `too_many_sentences`. That changes only which reason is reported when an answer breaks more than one rule; every check still runs on an answer that passes. No existing test's expected reason changed.
- **Low 1:** `sentenceOverrun` checks fields in the guard's order (summary, tradeoff, then paths).
- **Low 2:** an abbreviation continues a sentence for the length limit only before a lowercase word.
- Tests first: 7 new (6 red → green; guard test 13 passed before and after). All three summaries from the review are rejected as `hidden_outcome`; the honest two-sentence summary still passes. No test that existed before this PR changed.
- Rerun: vitest 856 passing (51 files) · tsc · lint · build OK · local smoke 8 passed, 1 skipped (N6); Ari's take 8.0 s.
- 6 live asks (same sets): 6 of 6 passed, 4.4–5.4 s.
- **Targeted probe (fresh subagent, 126 abbreviation + hidden-outcome phrasings):** compared on main vs this branch for the key cases:
  - Every leak it found also passes on main today: "e.g." / "i.e." / "vs." followed by the capitalised hidden name, unlisted abbreviations ("wks.", "etc."), an alias ("NLT"), a plain period between name and pair, "8 out of the 10" (not detected as a pair), the hidden name inside the visible program's own lines, and a hyphenated name. None is new in U15.
  - U15 closes two leaks main lets through (the review's "p.m." cases).
  - U15 adds false positives: honest summaries with "…6 p.m." followed by a digit or a quote mark and then a visible program's outcome are now rejected (fallbacks, not leaks). "approx." followed by a digit counts as a sentence end for the length limit, as on main.
- Smoke on preview after round 2 (SMOKE_REQUIRE_ARI=1, PR #32): passed, 8 passed, 1 skipped (N6); signed-in Ari's take (10.8 s)
- Smoke on production (SMOKE_REQUIRE_ARI=1, https://reroutenav.com): 8 passed, 1 skipped (N6); signed-in Ari's take (11.1 s), merge e917177.

**Verified (Lance):**

**Known limitations:**
- **Pre-existing hidden-outcome gaps (not from U15), found by the probe:** "e.g." / "i.e." / "vs." before the capitalised hidden name, unlisted abbreviations, aliases, a plain period between name and pair, "N out of the M", the hidden name in the visible program's lines, and spelling variants of the name. Worth a separate guard task before Demo Day.
- Round 2 rejects some honest phrasings ("6 p.m." followed by a digit or quote, then a visible program's outcome); those become fallbacks.
- Option A only removes false positives from abbreviations. A real over-long answer (like B's 4-sentence trade-off) still falls back. The field-level logs will show which kind happens; add Option B (one retry, shared deadline) only if real overruns keep appearing.
- 6 asks can't show whether the prompt line helped; it needs the field-level logs from production over a few days.
- The abbreviation list is short on purpose. A sentence that really ends in "etc." followed by a lowercase word would be undercounted.

**Commits:** 8727d99 (log catch-up), 130ab54 (U15 code + tests), e00e668 (Log U15), 7310077 (merge #31), 24a6ebf (round 2), plus the log updates.

## C4: About page, final copy (Sat Dec 5 – Sun Dec 6, 2026, W12)

**Goal:** An About page at `/about` with Lance's final copy, word for word.

**Built:**
- `/about` (static) inside the shared `PageShell`, with the site-wide "Sample data, not real opportunities." label and one `h1`, "Why Reroute". Sections in order: Why (no heading, under the intro), Who it's for, How it works, What it isn't, Ari. Sentence case throughout.
- How it works is three numbered road cards (Browse, Compare, Map it out), each with a neutral screenshot placeholder area (decorative, hidden from screen readers), joined by a dashed road line. On a phone the cards stack in one column and the road line is hidden (Lance's choice).
- Road line (`RoadLine.tsx`, the only client piece; `/about` stays static): fully drawn in the server HTML. After load, only if it starts off-screen, Motion hides it and draws it once with `pathLength` (through a mask so the dashes stay dashes) when it scrolls into view. Reduce Motion, or already in view, leaves it fully drawn and nothing animates.
- The closing line "Stuck between programs? Get with Ari and reroute." links to the example comparison (the demo trio).
- One approved copy change: in the Ari paragraph, "using the real data" became "using the numbers on the page". Everything else is Lance's wording exactly.
- Sidebar "About" item after Sample routes and before Admin (highlights on `/about` only); landing footer link "About Reroute" (footer only).
- Not touched: Ari, `compare/actions.ts`, `prisma/**`, projection, `scope.md`, `session-log.md`.

**Test changes (Lance approved each):**
- `appShell.test.ts`, label list: now `Browse, Compare, Ask Ari, Sample routes, About`. Reason: new nav item.
- `appShell.test.ts`, Admin-last order: now `…, Sample routes, About, Admin`. Reason: new nav item.
- Added assertions in that file: `/about` is active for About (and `/aboutx` is not), About links to `/about`, `showShell("/about")` is true.
- `aboutView.test.ts`: the placeholder assertions (every line a `[LANCE: …]`, the old eight-section list) were retired by design once the final copy landed (Lance approved Dec 6). They are replaced by: sections why, who, how, isnt, ari in order; one `h1` "Why Reroute"; one `h2` per later section; Lance's sentences present word for word; sentence-case headings; three numbered road cards with placeholder areas; the dashed line in the server HTML; the closing link; no `[LANCE` left, and no percent signs, program or organization names in the page text.

**Verified (automated):**
- New and replaced tests were red first (8 of 9 failing against the old page), then green. One of my own new assertions looked for `%` in the raw HTML and caught a CSS class (`right-[16.6667%]`), so it now checks the page text.
- vitest: 825 passing (49 files) · tsc: clean · lint: clean · build: OK, `/about` static
- Browser checks on the local production build (Playwright probes, not committed): at 1200 px the road line sits between the badges and there is no sideways scroll; at 390 px the line is hidden, the cards stack and there is no sideways scroll; with the page short enough that the road starts off-screen, the line goes from hidden through 0.18 and 0.64 to fully drawn in about a second; under Reduce Motion it is fully drawn at load. Screenshots at both widths were checked.
- Found and fixed during the browser check: the SVG ignored `left`/`right` and made the page 272 px too wide at 1200 px; it now has an explicit width.
- New Playwright checks in `e2e/about.spec.ts`: three cards and no sideways scroll at 390 px, the line fully drawn after scrolling into view, and fully drawn under Reduce Motion. They passed 5 runs in a row.
- Local smoke (3002, SMOKE_REQUIRE_ARI=1, `+smoked` user): 12 passed, 1 skipped (N6), including the signed-in Ari's take
- Smoke on preview (SMOKE_REQUIRE_ARI=1): 12 passed, 1 skipped (N6); signed-in Ari's take (11.9 s)
- Post-merge (origin/main with U15 #32 merged in; prompt-log conflicts kept all entries): vitest 866 passing (52 files), tsc clean, lint clean, build OK, local smoke (3002, +smoked) 12 passed, 1 skipped (N6); signed-in Ari's take (7.5 s). Preview smoke (SMOKE_REQUIRE_ARI=1) on the merged head: 12 passed, 1 skipped (N6); signed-in Ari's take (11.2 s).
- Smoke on production (SMOKE_REQUIRE_ARI=1, https://reroutenav.com): 12 passed, 1 skipped (N6); signed-in Ari's take (10.6 s), merge 191975b (PR #30).
- Reviewer subagent on the final version (task text verbatim): no high, no medium. Copy matches word for word; the approved change and the test-retirement reason are logged. Lows below.

**Verified (Lance):**
- Dec 6: visual check on the preview, approved for now.

**Known limitations:**
- The shell renders the page twice for a moment while it hydrates (once as the Suspense fallback, once as the content), so a test that looks up a unique element must wait for a count of 1. The new About checks do; this is the cause of the duplicate-element failures N6 hit earlier.
- The road line only animates when it starts off-screen. On a tall window where "How it works" is already visible, it just shows drawn.
- The Why section has no heading of its own (the title and intro serve it).
- "Paid programs in LA County" and "No program pays to be listed" are Lance's wording next to fictional programs; the What it isn't text says the programs are sample data.
- The "no org names" check covers a few seed names, not every possible name.
- The copy test finds each sentence anywhere on the page, so a paragraph moved to the wrong section would still pass (the section-order test only checks the section markers).
- A visitor who loads the page already scrolled past "How it works" gets no road animation (it just shows drawn).
- The Sample data label sits above the title and isn't in Lance's copy; `scope.md` requires it on every screen.

## U18: Build my stack (Sun Dec 6, 2026, W12)

**Prompt:** Pick 2 programs and their start months, see one combined month-by-month money line, saved in the browser only (no database, no sign-in). Reuse the Path Builder projection math; code owns every number. Lance's choices (Dec 6):
- Hand-off combine rule, with the line "B takes over from Month N".
- Year 1 only.
- A `/stack` page plus a "Build my stack" sidebar item after Compare.
- No link from /compare.
- Keep "Saved on this device only", the Clear button and the projection label.

**What was built:**
- `src/lib/stack/combineStack.ts` (core):
  - $0 before the first program starts (a known zero). Then the first program's own months until the second starts, then the second's own months (combined month m = its month m − start + 1).
  - Never adds two lines, so a program's expected job pay after it ends is never counted twice.
  - Unknown stays unknown. The Year 1 total, months at $0 and first paid month show only when every month is known.
  - Rejected: the same program twice, the second starting in the same month as the first or earlier, a start month outside 1–12 or not a whole number, a program that isn't in the list.
  - The second program can't start in the same month as the first, since the first would never count (Lance approved Dec 6).
  - The result carries the projection label.
- `src/lib/stack/stackStorage.ts`:
  - `localStorage["reroute.stack.v1"]` holds `{ v: 1, a: { programId, startMonth }, b: { programId, startMonth } }`, never money; numbers are recomputed every visit.
  - Bad JSON, the wrong version, a retired or unknown id, a bad month, or blocked storage all read as nothing saved.
- `src/lib/loadStackOptions.ts`: active programs with approved reports, each with its existing `projectPath` result (computed on the server). Any failure means unavailable, never a partial list.
- `/stack` page (request-time, inside Suspense) and `StackBuilder`:
  - two pickers, each with a start month
  - the hand-off line
  - 12 bars on one scale (dashed = $0, hatched = not enough info, a divider at the hand-off month)
  - Over Year 1, months at $0, first paid month
  - both effort lines, with "(if hired)" on JOB names
  - a "See it month by month" table
  - "Saved on this device only." and Clear
  - the "Sample data" banner and the projection label
- Sidebar: "Build my stack" after Compare (`/stack`, Layers icon).
- Not touched: Ari, `compare/actions.ts`, prisma, `projectPath`, `summarizePaths`, the chart files.

**Test changes:** `appShell.test.ts` nav-label assertions updated (label lists, `/stack` href, `activeKey("/stack")`, and `/stackx` not active). Reason: new nav item (Lance approved Dec 6). Red then green.

**Tests (tests first, red then green):**
- `combineStack.test.ts`: 16 tests (15 red against a stub; the "unknown program" case already matched the stub). Includes a seed check, CashOut Crew from Month 1 then Overnight Resident Aide from Month 3: $3,802 in Month 1, $3,476 from Month 3.
- `stackStorage.test.ts`: 17 tests (17 red).
- `loadStackOptions.test.ts`: 4 tests (4 red), database mocked.
- `e2e/stack.spec.ts`:
  - Pick two, see the hand-off line and label, 12 table rows; a reload keeps the stack; Clear empties it, and that also holds after a reload.
  - The second program starting first shows the error.
  - The error check first matched Next.js's route-announcer alert too, so it now matches our alert by its text.

**Review (fresh reviewer, task text verbatim, Dec 6):** no high flags.
- The four focus questions came back clean: lines are never added together, unknown months are never shown as a number or $0, only ids and start months reach localStorage, and the saved stack causes no hydration mismatch.
- Medium M1, **fixed** (Lance OK, tests first, 2 red then green): when every Year 1 month was a known $0, "First paid month" said "Not enough info", contradicting "Over Year 1: $0 · Months at $0: 12" beside it (seed: Big Rig Academy from Month 11, then Print Shop from Month 12). `combineStack` now returns `"none"` for that case, and `firstPaidLabel` shows "None in Year 1". Unknown months still show "Not enough info".
- Lows L1–L4: logged under Known limitations, not fixed (Lance).

**Verified (automated):**
- vitest: 868 tests across 53 files, all pass (before the M1 fix)
- `npx tsc --noEmit`: clean
- `npm run lint`: clean
- `npm run build`: passes, `/stack` partially prerendered (◐)
- Smoke local (`next start -p 3001`, SMOKE_REQUIRE_ARI=1, +smoke-b):
  - First run: the stack error check failed (the selector issue above), and Ari showed the backup answer (`too_many_sentences`, the known sentence-limit fallback; Ari is untouched here).
  - Rerun: passed, 10/10 including both stack specs and Ari's take (7.7 s).
- Smoke on preview (SMOKE_REQUIRE_ARI=1, +smoke-b, PR #33): passed, 10/10 including both stack specs and Ari's take (10.3 s) (before the M1 fix)
- After the M1 fix: vitest 870 tests across 53 files; tsc, lint and build clean. Smoke local (port 3001, SMOKE_REQUIRE_ARI=1, +smoke-b): passed, 10/10 including Ari's take (8.7 s)
- Smoke on preview after the M1 fix (SMOKE_REQUIRE_ARI=1, +smoke-b): passed, 10/10 including both stack specs and Ari's take (9.6 s)
- Merged origin/main (#32 U15, #30 C4), 53007cd. Conflicts resolved: prompt-log (U18 kept whole at the end; main's entries unchanged), `AppShell.tsx` icons, and the `appShell.test.ts` nav lists combined to Browse, Compare, Build my stack, Ask Ari, Sample routes, About (both approved placements; no assertion dropped). Then: vitest 905 tests across 55 files; tsc, lint and build clean.
  - Stack spec: text matches made visible-only (Next keeps a hidden copy of the page; same fix as the N6 selectors, b67944a), with the same assertions (d40bf95).
  - Smoke user +smoke-c for this run, because +smoke-b hit its daily limit (one local run after the merge failed with "smoke user over today's limit").
  - Smoke local (port 3001, SMOKE_REQUIRE_ARI=1, +smoke-c): passed, 14/14 including both stack specs, the About specs and Ari's take (9.8 s)
  - Smoke on preview (SMOKE_REQUIRE_ARI=1, +smoke-c): passed, 14/14 including Ari's take (10.2 s)
- Smoke on production (SMOKE_REQUIRE_ARI=1, +smoke-c, https://reroutenav.com): passed, 14/14 including both stack specs and Ari's take (12.1 s), merge 3399c3d (PR #33).

**Verified (Lance):**

**Known limitations:**
- Year 1 only: no Years 2, 3 or 5 for a stack (that would need `projectPath` to compute any month; post–Demo Day).
- Hand-off drops any stipend from the first program still due after the second takes over (late pay caught up in a later month), so the line can be lower than real life. Review L1 example: Block Builders (first pay after 35 days) from Month 1, then CashOut Crew from Month 2: about $2,400 of Block Builders' first payout never shows.
- A stack whose taking-over program has no outcome numbers shows unknown months after its program ends (correct, but may surprise).
- Saved on this device only: on a shared computer the next person sees the stack until someone presses Clear.
- The month bars aren't keyboard-focusable; the "See it month by month" table has the same numbers.
- Review L2: after the first edit or Clear, the page reads only this tab's edits, so a Clear in another tab doesn't show here, and this tab's next edit saves the old stack again.
- Review L3: only a valid stack is saved, so after an invalid pick (same program, or the second starting first), a reload brings back the last valid stack instead of the page as you left it.
- Review L4: the "not enough info" bar is a hatched block at half height, which can look like a value; the Path Builder chart fills the whole column instead. The table is correct.

## U27: Ari guard closes older hidden-outcome leaks (Sun Dec 6, 2026, W12)

**Goal:** Close the hidden-outcome leaks main already allowed (found by the U15 probe), stricter only, never looser. Lance chose fixes 1–6 from the plan and skipped 7 (aliases).

**Decisions:**
- **Fix 1: visible programs' own lines.** A pair in a clause that names a hidden program → `hidden_outcome` ("Next Level Tech saw 8 of 10." in Gold Coast's line). A clause with no name still belongs to the line's own program.
- **Fix 2: more pair wordings.** "out of the / those / these" and "of those / these" now count as pairs ("of the" already did). This also tightens the real-pair check: a made-up "2 out of the 10" is now `unknown_pair`.
- **Fix 3: next-sentence carry-over** (summary and tradeoff). A sentence with a pair that names no program, right after a sentence naming a hidden program → `hidden_outcome` ("Next Level Tech runs evenings. 8 of 10 got a job.").
- **Fix 4: name variants.** Hidden names match after normalizing (lowercase; hyphens and punctuation become spaces; spaces collapse), by substring, plus the first two words of a longer name when no other program shares them ("Next Level"). Lance OK'd the small "next level" false-positive risk.
- **Fix 5:** for the hidden check, "e.g.", "i.e." and "vs." never end a sentence.
- **Fix 6:** the hidden check keeps a sentence together across a longer abbreviation list (hr(s), wk(s), mo(s), min(s), etc., Inc., Prog., U.S., plus a.m., p.m., approx.) unless a capital follows. The length counter keeps its short list.
- **Only `src/lib/ari/checkAriAnswer.ts` and its tests changed** (Lane C is on styling in parallel).

**Verified (automated):**
- Tests first: 32 new (25 red → green; 7 guards held). Review round: 3 more (2 red → green; the third, a fix-6-only case, was shown to fail with the list shrunk to main's). 35 U27 tests; no existing test changed.
- **Probe (126 phrasings, main vs this branch):** leaks accepted on main 58 of 105, on this branch 3 of 105. Honest or ambiguous phrasings rejected: 8 of 19 on both, the same ones. Nothing main rejects is accepted here.
  - The 3 still accepted: the aliases "The N.L.T. Fellowship…" and "The Next Lvl. Tech Fellowship…" (fix 7, skipped), and "8 of 10 got a job at 6 p.m. Next Level Tech, that is." (name after the pair, across a capital).
- vitest: 940 passing (56 files) · tsc · lint · build OK · local smoke 14 passed, 1 skipped (N6); Ari's take 7.8 s
- 6 live asks (demo trio, B's round-5 answer sets): 6 of 6 passed, 4.7–5.2 s (also 6 of 6 before the review fixes).
- **Reviewer subagent: 1 high, 3 medium, 3 low.**
  - **H1 (fixed):** the wider pair pattern could swallow a number ("6 of those 7 of 10" hid the made-up "7 of 10", which main rejects). Pairs are now scanned with both the new and main's exact pattern, so U27 can only add pairs.
  - **M1 (fixed):** this entry, with aliases under Known limitations.
  - **M2 (fixed):** the fix-6 tests were also caught by fix 3; added a visible-line case only fix 6 catches. Note: "Next Level Tech. Fellowship saw 8 of 10." is caught by fix 3 in summary/tradeoff, not by normalizing.
  - **L2 (fixed):** a name with no a-z/0-9 normalized to nothing; main's raw lowercase names are kept as well.
  - **M3, L1:** logged below.
  - **L3:** the six fixes landed in one commit (31a1cc1) rather than one per red → green cycle; the review fixes are a separate commit (6effe5c).
- Smoke on preview (SMOKE_REQUIRE_ARI=1, PR #34), run 1: 12 passed, 2 failed, 1 skipped. The signed-in spec got the backup answer (15.7 s). Vercel logs (Lance checked): `[ari] backup answer: too_many_sentences (tradeoff: 3 > 2)`, a real 3-sentence trade-off, not U27. "share form keeps answers after an error" didn't find an element (6.0 s; that spec doesn't touch Ari). Run 2: 14 passed, 1 skipped; Ari's take 9.9 s.
- Smoke on production (SMOKE_REQUIRE_ARI=1, https://reroutenav.com): 14 passed, 1 skipped (N6); signed-in Ari's take (10.9 s), merge 1835ec8.

**Verified (Lance):**

**Known limitations:**
- **Aliases and made-up names (fix 7, skipped):** "N.L.T.", "NLT", "Next Lvl. Tech" are not matched.
- **New false positives from fix 3:** an honest answer that names a hidden program, then a visible program by a nickname ("CashOut's 2 of 11", "the solar one had 8 of 10"), is rejected because the nickname doesn't count as naming a program. It falls back to the backup. The demo trio has no hidden program, so the demo isn't affected.
- **New false positives from fixes 1 and 2:** "8 of 10 reported a job compared with no count yet for Next Level Tech." in a visible line (no clause break; with a comma it passes); "3 of those 6 months" or "one of these two options" in a hidden program's own line. Main already rejected the same wording with "of the".
- "Next Level Tech. Fellowship saw 8 of 10." in a visible program's line still passes (the period splits the name, and fix 3 covers summary and tradeoff only).
- Round 2's honest false positives ("6 p.m." followed by a digit or quote, then a visible outcome) and "approx." followed by a digit counting as a sentence end are unchanged; fixing them would need a looser rule.

**Commits:** 9296c66 (U15 production smoke line), 31a1cc1 (fixes 1–6 + tests), 6effe5c (review fixes), plus this log commit.

## Phase 1: design foundation, Reroute 2.0 (Sun Dec 6, 2026, W12)

**Goal:** Switch the app to the Reroute 2.0 tokens in one pass without changing any page layout. Old token names point to new values, so pages keep working. Plan and palette: `docs/design/DESIGN-SYSTEM.md`, status: `docs/design/PROGRESS.md`. Pulled forward from Tue Dec 8 by Lance.

**Built (8 small commits, plus review fixes):**
- **Tokens** (`globals.css`): hex palette for light and dark (Warm Canvas, Midnight Asphalt, Deep Slate, Signal Amber, Burnt Amber, Route Teal, Balanced Slate adjusted to `#5F6B76` / `#8D9AA4`, teal `#1FB5A7` text and `#00A496` fill on dark, errors `#B3261E` / `#FF8A80`). New tokens `--action`, `--action-foreground`, `--teal-text`, `--edge`, `--focus`. `--primary` stays the accent-text color (38 uses), so no page changed. Path Builder colors untouched. This commit also gave `--destructive` the new error colors, so the planned separate "error color" commit was folded in.
- **Fonts:** Manrope (headings) + Atkinson Hyperlegible Next (body and numbers), two fonts (Lance's decision; not Inter). Space Grotesk and Atkinson Mono removed (nothing used the mono font). `.num` tabular-numerals utility (the font file has `tnum`, checked).
- **Focus:** one global, unlayered solid 3 px `:focus-visible` ring (2 px offset). 47 old translucent-ring classes removed from 11 files (the old light ring was about 2.0:1 on the page).
- **Button:** default variant = Signal Amber fill with a dark label, gentle bottom shadow, lift on hover, compress on press, flat disabled; new sizes `action` (52 px), `action-lg` (56 px on phones), `icon-action` (48 px) added next to the old ones; outline has a 3:1 edge.
- **Card primitive** (`ui/card.tsx`): 20 px radius, padding, hairline plus shadow, selected = 2 px outline plus a checkmark plus "Selected" for screen readers. Not applied to any page yet.
- **Motion:** constants and CSS follow the new ranges (button 140 ms, page 200 ms with 6 px, route 1.0 s, chart 0.5 s, status 0.2 s). `motion.md` rewritten (no count-ups, no loops). `PathChart.tsx` timing not touched (Lane B).
- **Bottom nav on phones:** Explore, Compare, Routes, Ask Ari, More (More opens a sheet with Build my stack, About, and Admin for authorized users only; display only, the server still checks). Amber cushion on the active item, labels always shown, 44 px or taller. The "Menu" slide-over is gone. The desktop sidebar keeps its own labels and also gets the amber active item. The Compare bar on Browse sits above the nav.
- **Docs:** `scope.md` route names (display names decided Dec 6, applied in U21), `motion.md`, a CLAUDE.md pointer to the design docs (a plain pointer, not an `@` import, so the long docs don't load every session), Lance's Dec 6 visual check of C4 and the C4 production smoke (first commit, from `c-next`).
- Not touched: page layouts, `PathChart`, `PathBuilder`, `src/lib/projection/**`, Ari logic, `compare/actions.ts`, `prisma`, auth.

**Test changes (Lance approved):**
- `appShell.test.ts`: only additions, reason "bottom nav + More (Lance approved Dec 6)": `mobileNav` labels, hrefs and keys, Admin only for admins, `moreActive`. No existing assertion changed (the sidebar labels are unchanged).
- No other existing test changed. All other tests are new.

**Verified (automated):**
- New tests (tests first, red then green): `contrast` (5), `designTokens` (68: 31 pairs in light and dark read from the real stylesheet, approved palette values, Path Builder colors unchanged, new tokens registered, one global focus ring, no old ring classes, no `bg-input` fills), `buttonVariants` (10), `card` (5), `motion` (9), `appShell` (+5)
- vitest: 1007 passing (60 files) · tsc: clean · lint: clean · build: OK
- e2e `bottom-nav.spec.ts` (new, 5 tests; stable over 6 runs): the five items at 390 px, More sheet and Escape, More → About with More highlighted, items 44 px or taller, no sideways scroll at 320 px, Compare bar fixed above the nav with the last card clear, sidebar only at 1280 px
- Local smoke (3002, SMOKE_REQUIRE_ARI=1, `+smoked` user): 19 passed, 1 skipped (N6); signed-in Ari's take (7.9 s)
- Screenshots of every route at 390 and 1280 px (landing, programs, a program, compare, routes, stack, about, navigator signed out, sign-in), the More sheet, the focus ring, and Browse with the Compare bar: `docs/design/references/phase1/`. No sideways scroll anywhere except `/stack` at 390 px (14 px), which is already that way on production (Lane B).
- Reviewer subagent (task text verbatim): no high. 4 mediums, all fixed: (1) no `viewport-fit=cover`, so the safe-area padding did nothing on iPhones; (2) the Compare bar could cover the last card. Browser check found the real cause: `.page-enter` kept a transform on `<main>`, which made the "fixed" bar stick to the end of the page, not the screen. This was already on production since C2. Fixed with `backwards` fill and a test; (3) disabled fields became a dark gray block because `--input` is now the 3:1 edge color; (4) `scope.md` claimed a rename the code hasn't had yet. Also fixed: Reduce Motion no longer lifts the button (low).
- Smoke on preview (SMOKE_REQUIRE_ARI=1): 19 passed, 1 skipped (N6); signed-in Ari's take (10.8 s), including the new bottom-nav and About specs on the preview
- Post-merge (origin/main with U27 #34 merged in; prompt-log conflict kept all entries): vitest 1042 passing (61 files), contrast and token tests 73 passing, tsc clean, lint clean, build OK, local smoke (3002, +smoked) 19 passed, 1 skipped (N6); signed-in Ari's take (8.3 s). Preview smoke on the merged head, first run: signed-in Ari failed with "smoke user over today's limit" (the other 18 passed). After the smoke users were added to ARI_RAISED_LIMIT_USER_IDS on Dec 6 (Lance approved) and the preview was redeployed, rerun: 19 passed, 1 skipped (N6); signed-in Ari's take (11.0 s).
- Smoke users were added to ARI_RAISED_LIMIT_USER_IDS on Dec 6 (Lance approved).
- Smoke on production (SMOKE_REQUIRE_ARI=1, https://reroutenav.com): 19 passed, 1 skipped (N6); signed-in Ari's take (9.6 s), merge 9e0741d (PR #35).

**Verified (Lance):**
- Dec 6: approved from 390 px screenshots.

**Known limitations:**
- The Atkinson font override warning appears at build ("Failed to find font override values"); it was there before and changes nothing visible.
- The More sheet traps Tab and closes on Escape but doesn't make the page behind it inert; `aria-modal` covers screen readers.
- "Compare" and "Ask Ari" both lead to the example comparison, so Ask Ari is never highlighted (as in the sidebar).
- The global focus ring is clipped inside `overflow-hidden` parents; the sidebar has 8 px of padding, enough for the 5 px ring.
- Focus now shows on the Path Builder chart marks (they hid it with `outline-none`); looks to check in Lane B's facelift.
- The Card checkmark sits at the top-right and could cover content when a lane adopts it; adjust there.
- `/stack` overflows 14 px sideways at 390 px (fieldsets), on production too; Lane B.
- Sample routes keep their old names in code until U21.
- Phase 1 leaves most pages on the old sizes and shapes; the facelift lanes adopt the new button sizes and cards.

## U21: Sample routes redesign (Sun Dec 6, 2026, W12)

**Prompt:** Logic first, then the layout after Lane C's design foundation (#35) merged. Option A from `docs/design/DESIGN-SYSTEM.md`:
- one road at a time (tabs)
- three key-moment pins on the chart
- big totals: Year 1, months with no income, how it ended
- the month list folded behind "See it month by month"
- a small totals strip for all three
- "Sample data" and the fictional labels kept

Display names Short-term income / Steady training / Combined pathway (ids unchanged). Phone first (390 px), then 1280 px. Also fix `/stack` overflowing 14 px sideways at 390 px.

**What was built:**
- `src/lib/routes/keyMoments.ts` (tests first, 12 red then green; Lance approved the picks as is, earlier-on-a-tie):
  - The rules, in order: how it ended → first job → first month with no income → the biggest month-to-month change (earlier month on a tie) → the first month home, only as filler.
  - One moment per month, at most 3. The amounts and notes are copied from the route; nothing is invented.
  - Picks: Short-term income 3 / 4 / 12; Steady training 1 / 7 / 12; Combined pathway 2 / 8 / 12.
  - These rules differ slightly from the U21 plan in `PROGRESS.md` ("first month with income"); Lance approved these.
- `src/lib/routes/displayNames.ts` (tests first, 3 red then green): the three display names; an unknown id falls back to its own name.
- `src/lib/routes/tabKeys.ts` (tests first, 5 red then green): Left/Right move between tabs and wrap; Home/End jump to the ends.
- `/routes` (`RoutesView` is now a client component; the page passes program names from the server so seed data stays out of the browser bundle):
  - a tab row (48 px, `role="tablist"`, arrow keys; on phones it scrolls sideways inside its own box)
  - the road card with the person "(fictional)" and the tagline
  - three big totals (28/32 px, tabular numbers)
  - 12 bars on one scale shared by all three roads, with numbered pins at the key moments
  - a "Key moments" list giving each pin in words ("Month 3: First month with no income", that month's amount and note)
  - "See it month by month" in a `<details>`
  - "All three side by side": three buttons that switch the tab, with "Showing" on the current one and no ranking or "best"
  - the footer "Fictional routes built from sample data. Not a promise."
  - the label "Sample data, not real opportunities. Fictional routes."
  - Month numbers are 12 px (they were 10 px).
- `/stack`: the two `<fieldset>`s were as wide as the longest program name, so the page was 404 px wide at 390 px. Now `min-w-0` on the fieldsets and `w-full min-w-0` on the selects; the page is exactly 390 px.
- Screenshots: `docs/design/references/u21/routes-390.png`, `routes-1280.png`, `stack-390.png`, `stack-1280.png`. In full-page phone shots the fixed bottom nav shows partway down the page; that's how full-page screenshots handle a pinned bar.

**e2e changes:**
- New `e2e/routes.spec.ts`. Reason: the new layout.
  - Tabs show one road with its totals and 3 key moments; the month list is folded, then 12 rows.
  - Arrow keys move between tabs; a strip item switches the tab; no "best", "rank" or "winner".
  - No sideways page scroll at 390 px.
  - `/routes` is static HTML, so the tab tests first retry a click until React has hydrated.
- `e2e/stack.spec.ts`: one new check, no sideways page scroll at 390 px with long program names picked. Reason: guards the overflow fix. No existing assertion changed.

**Verified (automated):**
- vitest: 1060 tests across 64 files, all pass (after merging origin/main with #35)
- `npx tsc --noEmit`: clean
- `npm run lint`: clean
- `npm run build`: passes, `/routes` static (○), `/stack` partially prerendered (◐)
- Overflow measured with Playwright at 390 px: `/routes` scrollWidth 390 (only the tab row extends, inside its own box); `/stack` 404 before, 390 after.
- Smoke local (port 3001, without SMOKE_REQUIRE_ARI, +smoke-c): 23 passed, 1 skipped, including signed-in Ari's take (8.2 s)
- Smoke on preview (SMOKE_REQUIRE_ARI=1, +smoke-c, PR #38): passed, 23 passed, 1 skipped, including the 3 routes specs and Ari's take (10.4 s)

- Smoke on production (SMOKE_REQUIRE_ARI=1, +smoke-c, https://reroutenav.com): passed, 23 passed, 1 skipped, including the 3 routes specs and Ari's take (11.2 s), merge 471e012 (PR #38).

**Verified (Lance):**
- Dec 6, approved from 390/1280 screenshots

**Known limitations:**
- `/stack` still has 10 px month numbers under its bars (DESIGN-SYSTEM says 12; Lane B's facelift).
- The phone layout stacks the three big totals in one column (they don't fit side by side at 28 px).
- The pins are numbered markers on the bars; the words for each pin are in the Key moments list right under the chart, not on the chart itself.
- `docs/design/PROGRESS.md` still describes the earlier pin rules and has U21 unticked.

## U25 part 1: Programs facelift (Sun Dec 6, 2026, W12)

**Goal:** The Programs list and the program page use the Reroute 2.0 tokens: pay is the biggest figure, the outcome "X of Y" sits right under it, name and org/area are quieter. Branch `u25-programs`, built on top of `c-next` (which carries the Phase 1 production log commit, pushed first).

**Built:**
- **Program card** (`ProgramCard`, new `SelectableCard`, new `PayLine`): order is name, org · area (small, muted), pay (28/32 on phones and 32 on desktop, bold, tabular), the outcome right under it, then the Compare checkbox. One column at 390 px, two from `md`. It uses the Card primitive (20 px radius). A picked card gets a 2 px outline, a checkmark and "Selected" for screen readers (`SelectableCard` is the one client piece; the card text stays server-rendered). Keyboard focus on the title link now rings the whole card (3 px, 2 px off) and the link draws no second outline. The Compare checkbox pattern is unchanged (same label, accessible name and stretched-link behavior); its label is 44 px tall.
- **Pay display** (`src/lib/payDisplay.ts`, display only): splits the trailing "(conditions apply)" / "(conditions may apply)" note under the figure in quieter text, and steps long non-cash lines down in size (28 → 24 → 20 px) so "No cash — Class A CDL training…" doesn't shout. `formatPay` and `programOutcomes` are untouched; the figure and note put back together equal the original text (tested).
- **Program page:** the same hierarchy. Pay and "Where it led" now share one Card, pay first and biggest, the outcome right under it, the evidence notes after it. The `h1` is deliberately smaller than before (24 px on phones, 28 on desktop) so the pay is the biggest figure; this is under the "page heading 28/36" scale. Headings "Pay" and "Where it led" are unchanged.
- Not touched: Compare, Path Builder, routes, stack, landing, Ari, `compare/actions.ts`, `prisma`.

**Test changes:** none to existing tests or e2e (`program-card.spec.ts` passes unchanged: it still clicks the card's second `<p>`, which is the pay line). All new: `payDisplay` (6), `programLayout` (17), and `e2e/programs-layout.spec.ts` (4, for the new layout: one column and size order at 390 px, a picked card's checkmark and "Selected", two columns at 1280 px, program page order and no sideways scroll).

**Verified (automated):**
- Tests first: `payDisplay` red against a missing module, `programLayout` red against missing `PayLine` and the old layout (2 detail tests), the focus-ring test red then green
- vitest: 1065 passing (63 files) · tsc: clean · lint: clean · build: OK
- e2e `programs-layout.spec.ts` + `program-card.spec.ts`: 7 passed, stable over 3 runs after each change
- Browser check: with the title link focused, the card has a solid 3 px outline and the link has none
- Local smoke (3002, no SMOKE_REQUIRE_ARI): 22 passed, 1 skipped (N6), 1 failed: the signed-in Ari check hit "smoke user over today's limit". The local `.env` doesn't have the raised limit (Lance raised it on Preview and Production). Not related to this change; the preview smoke below is the gate.
- Screenshots of `/programs` and one program page at 390 and 1280 px, plus the selected card and the card focus ring: `docs/design/references/u25/`. No sideways scroll at either width.
- Reviewer subagent (task text verbatim): no high. 1 medium, fixed (the card lost its whole-card focus ring; now restored with a test). Lows below.
- Smoke on preview (SMOKE_REQUIRE_ARI=1): 23 passed, 1 skipped (N6); signed-in Ari's take (10.5 s), including the new programs-layout specs and the unchanged program-card specs on the preview
- Post-merge (origin/main with U21 #38 merged in; prompt-log conflict kept all entries): vitest 1083 passing (66 files), tsc clean, lint clean, build OK. Local smoke (3002, no SMOKE_REQUIRE_ARI): 26 passed, 1 skipped (N6), 1 failed: the signed-in Ari check hit the daily limit locally (the local .env doesn't have the raised limit). Preview smoke (SMOKE_REQUIRE_ARI=1) on the merged head: 27 passed, 1 skipped (N6); signed-in Ari's take (10.6 s).
- Smoke on production (SMOKE_REQUIRE_ARI=1, https://reroutenav.com), merge 9713fd8 (PR #37), first run: 26 passed, 1 skipped (N6), 1 failed. The signed-in Ari check failed at `ari-signed-in.spec.ts:35` ("SMOKE_REQUIRE_ARI=1 but the backup answer showed"). Vercel log for that run (from Lance): "[ari] backup answer: too_many_sentences (tradeoff: 3 > 2)". Not caused by U25 (no Ari code touched); U28 (PR #36, Lane A) fixes it. Not rerun, by Lance's decision. The preview run of the same merged head had passed (Ari's take, 10.6 s).

**Verified (Lance):**
- Dec 6: approved from 390/1280 screenshots.

**Known limitations:**
- The checkmark badge sits under the stretched link, so tapping it opens the program instead of toggling Compare (use the checkbox).
- The size step for the pay line is chosen by length (up to 24 characters large, up to 38 medium, longer small). A 20 to 24 character figure at 28 px could wrap to two lines on a very narrow phone; none of the seed programs does at 390 px.
- The conditions note is split off only when `formatPay` ends with "(conditions apply)" or "(conditions may apply)"; if that wording changes, the note stays in the figure (a test on the current wording would then fail).
- `programs-layout.spec.ts` counts exactly one `svg` in a card (the checkmark), so it needs updating if an icon is added to the card.
- The "Compare" label is 16 px and 44 px tall, so cards are slightly taller than before.
- The program page `h1` is smaller than the design scale's page heading, on purpose.

## U23 part 1: Landing + About facelift (Sun Dec 6, 2026, W12)

**Goal:** The landing page gets one primary and one secondary action, three steps, and the is/isn't folded away; its top bar stops wrapping at 390 px. The About page moves to the new tokens with no copy change. Branch `u23-landing-about`, built on `c-next` (which carries the U25 production log commit).

**Built:**
- **Landing** (`src/app/page.tsx`): the headline and the Sample data label are kept. ONE primary button "Explore programs" (amber, 56 px on phones, 52 px on desktop) and ONE secondary action "See an example comparison" (outline button); "See three sample routes" and "Browse programs" are gone from the page. The headline is now 36 px on phones and 60 px on desktop. Under the road image (kept as is): three numbered step cards, "Know what it pays." / "See where it leads." / "Make your own choice.", then "No rankings. No pressure. You decide.", then a closed expandable section "What Reroute is, and isn't" holding the same is/isn't words as before. The three old point cards are gone. Footer unchanged.
- **Top bar** (`SiteHeader`, rendered only on the landing page): now dark like the page, one line at 390 px. "Compare example" is hidden below 640 px (the secondary button is that same link); Programs, Routes and Sign in stay, because the landing page has no phone nav and "Routes" would otherwise be unreachable from it.
- **About** (`AboutView`): same words. h1 28/36 and h2 22/26 on the type scale, the three road cards are Card primitives (20 px radius), step badges are amber with a dark number, the closing link is 48 px tall.
- **Bug fix, Phase 1:** the Button base forced `border-transparent`, which beat `border-edge` in the stylesheet, so every outline button had no border. Now only the non-outline variants set a transparent border. This is a visible change on outline buttons elsewhere (Admin row buttons, Retire/Un-retire, pending-report rows, Build my stack's Clear, "Share what happened"): they now have the 3:1 edge. I checked "Share what happened" on a program page (screenshot below); I could not screenshot the signed-in Admin pages.
- Not touched: Compare, Path Builder, routes, stack, programs, Ari, `compare/actions.ts`, `prisma`.

**Test changes (reason: new layout, Lance's instructions):**
- `e2e/smoke.spec.ts`: one selector, the landing link "Browse programs" → "Explore programs", because the task renames the primary button. Same step, same destination.
- Everything else is new: `landingView` (8), `aboutView` (+3, additive), `buttonVariants` (+1, the border rule), `e2e/landing.spec.ts` (3). No existing assertion changed or removed.

**Verified (automated):**
- Tests first: `landingView` red (5 failing) against the old page, the 3 new `aboutView` tests red, the button-border test red (it caught the Phase 1 bug), then green
- vitest: 1095 passing (67 files) · tsc: clean · lint: clean · build: OK, `/` and `/about` static
- e2e `landing.spec.ts` + `about.spec.ts` + programs + program-card + bottom-nav: 19 passed, stable over 3 runs
- Browser checks: at 390 px the top bar is under 64 px tall (one line), no sideways scroll on `/` or `/about`, both actions 52 px or taller; the outline button has a visible `rgb(141,154,164)` border on the dark landing
- Local smoke (3002, no SMOKE_REQUIRE_ARI): 29 passed, 1 skipped (N6), 1 failed: the signed-in Ari check hit the daily limit locally (the local `.env` doesn't have the raised limit); not related
- Screenshots of `/` and `/about` at 390 and 1280 px, the landing with the is/isn't opened, and "Share what happened" (an outline button): `docs/design/references/u23/`
- Reviewer subagent (task text verbatim): no high. 2 mediums: (1) Routes was unreachable from the landing page on phones (no phone nav there) → fixed, Routes stays in the top bar; (2) the button border fix reaches Admin and forms → stated above. Lows below.
- Smoke on preview (SMOKE_REQUIRE_ARI=1): 30 passed, 1 skipped (N6); signed-in Ari's take (11.0 s), including the new landing specs and the updated landing → browse → compare → Ask Ari smoke on the preview
- Smoke on production (SMOKE_REQUIRE_ARI=1, https://reroutenav.com): 30 passed, 1 skipped (N6); signed-in Ari's take (11.5 s), merge a8c0020 (PR #40).

**Verified (Lance):**
- Dec 6: approved from 390/1280 screenshots.

**Known limitations:**
- The landing page has no phone bottom nav (it keeps its own look), so on phones its only links are the two actions, the top bar (Programs, Routes, Sign in) and the footer.
- The Admin outline buttons now have a border; not screenshot because Admin needs a signed-in navigator.
- On landing, the "What Reroute is, and isn't" heading is now a `<summary>`, and the Reroute is / isn't headings are h2s inside a closed `<details>`, so the heading list shows them only when opened. The steps section has an aria-label, not a heading.
- `landing.spec.ts` waits for exactly one `details` before its checks (the shell briefly renders a page twice while it hydrates) and reads the top bar as the first `header`.
- The About closing link lost its `outline-none`, so it uses the global focus ring like everything else.
- The new hero image comes later; the road is still the old gradient.

## U24: Compare + Path Builder + Build my stack facelift (Sun Dec 6, 2026, W12)

**Prompt:** Layout and styling only, using `docs/design/DESIGN-SYSTEM.md`:
- selected programs as compact chips with a clear Remove
- summary labels "Money now" / "First-year earnings" / "Long-term potential" (keep "if hired")
- the Ari panel labeled "Ari is an AI explainer, not a case manager", with the note folded by default
- `/stack` month numbers at 12 px and its 3 totals readable on phones
- Routes: the third tab visible at 390 px

No change to any number, the projection, chart math, Ari logic or prisma.

**What changed:**
- **Compare:**
  - The selected programs are compact chips: name (still an `h2` link to the program page, which `navigator-crud.spec.ts` relies on), organization, and a visible "Remove" with an X icon (`aria-label="Remove <name>"`, 44 px).
  - "Comparing 3 programs" above the chips.
  - Pay is the strongest figure (24/28 px, tabular), and "X of Y got a job" is in teal text, both with the same words.
  - Row headings are sentence case (they were all-caps), and cards use the new radius and shadow.
- **Path Builder** (`summaryText.ts` labels only): first "Money now" / "First-year earnings" / "Long-term potential"; after Lance's review, **"Most money now" / "Most in year one" / "Most long-term"** (Lance's wording, Dec 6). Same paths, same ties, "(if hired)" kept. New heading size and cards. Chart, numbers and the screen-reader table unchanged.
- **Ask Ari** (`AskAriPanel.tsx` layout only):
  - "Ari is an AI explainer, not a case manager." right under the heading, and "You make the decision."
  - The note folds behind "Add your situation (optional)" (`<details>`). Open or closed, it stays part of the form, so Ari's input is unchanged.
  - The tap answers are 48 px radio cards: amber fill plus a checkmark when picked (never color alone), and the solid 3 px focus ring.
  - The Ask button uses the new 56/52 px size, and the note hint is 14 px (was 12).
  - After Lance's review: under the folded note, "Your note goes to Ari (made by Anthropic) to answer you. Reroute doesn't save it." (Lance's wording). The hint dropped its "Not saved." so the two don't repeat; it keeps the counter and "Leave out names and case details."
- **`/stack`:** month numbers 12 px (were 10); the three totals are 28/32 px tabular figures, one per row on phones; the chart caption and projection label are 14 px; new card style.
- **`/routes`:** the tabs wrap onto a second line at 390 px, so all three are in view (they used to scroll inside their own box).

**Test changes (reasons):**
- `pathChartText.test.ts` "labels the three summaries…": the expected labels changed to the new ones (Lance's U24 labels), and again to "Most money now" / "Most in year one" / "Most long-term" (reason: Lance's wording, Dec 6). Red first, then green, both times. Same paths, ties and "no best" check.
- `e2e/routes.spec.ts`: the 390 px test now also checks that every tab is fully on screen (the tabs wrap now). Renamed to match.
- New `e2e/compare-layout.spec.ts` for the new layout (labels updated to Lance's wording, plus a check that the privacy line shows): chips with a labeled Remove (and Remove works), the three summary labels with "(if hired)", the AI-explainer label, the note folded until opened, and no sideways scroll at 390 px.

**Verified (automated):**
- vitest: 1083 tests across 66 files, all pass (after merging origin/main with #37)
- `npx tsc --noEmit`: clean
- `npm run lint`: clean
- `npm run build`: passes
- Playwright (port 3001): compare-layout, routes, stack and smoke specs, 12 passed
- Width at 390 px: `/routes` 390, `/stack` 390, `/compare` (demo trio) fits (spec)
- Screenshots: `docs/design/references/u24/compare-390.png`, `compare-1280.png`, `stack-390.png`, `stack-1280.png`, `routes-390.png`, `routes-1280.png`
- Smoke local (port 3001, without SMOKE_REQUIRE_ARI, +smoke-c): 30 passed, 1 skipped, including Ari's take (8.8 s)
- Smoke on preview (SMOKE_REQUIRE_ARI=1, +smoke-c, PR #39): passed, 30 passed, 1 skipped, including the 3 compare-layout specs and Ari's take (10.7 s)

- After Lance's review (labels, privacy line): merged origin/main (#40 U23; prompt-log conflict, all entries kept, U24 kept whole at the end); vitest 1095 tests across 67 files, tsc and lint clean, build OK. `/compare` screenshots retaken with the new labels and the privacy line.
  - Smoke on preview after the merge (SMOKE_REQUIRE_ARI=1, +smoke-c): passed, 33 passed, 1 skipped, including the 3 compare-layout specs and Ari's take (11.3 s)
- Smoke on production (SMOKE_REQUIRE_ARI=1, +smoke-c, https://reroutenav.com), merge 7ffc8d8 (PR #39): **failed, 1 test**. The signed-in Ari check showed "Backup answer (Ari is unavailable right now)" after 15.7 s (`ari-signed-in.spec.ts:35`). Every other spec passed, including the 3 compare-layout specs. The reason code is in the Vercel log (not visible here). U24 changed no Ari logic: the note is folded but still part of the form, and the spec doesn't type a note. The same check failed once on production after U25 (`too_many_sentences`, tradeoff 3 > 2), which PR #36 (U28) addresses; #36 is still open. Not rerun (Lance decides).

**Verified (Lance):**
- Dec 6, approved from screenshots + label and privacy-line changes

**Known limitations:**
- Ari's own answers and the template fallback still say "Most today: …" (Ari logic is out of scope), while the summary row says "Most money now".
- The privacy line says the note goes to Anthropic; that is true when signed in and under the limit. Signed out (or over the limit) the note isn't sent at all.
- The `/stack` bars still use the old accent color (no design change asked).

## Ari privacy line: "When you're signed in" (Sun Dec 6, 2026, W12)

**Prompt:** Change the U24 privacy line to "When you're signed in, your note goes to Ari (made by Anthropic) to answer you. Reroute doesn't save it." (Lance approved, from the U24 accuracy note: signed out, or over the daily limit, the note isn't sent at all). Update its test. Ship it the safe way.

**What changed:** `AskAriPanel.tsx`, the one line under the folded note. No Ari logic changed.

**Test change:** `e2e/compare-layout.spec.ts` expects the new line. Reason: Lance's wording. Red against production's old line, then green locally.

**Verified (automated):**
- vitest: 1095 tests across 67 files, all pass
- `npx tsc --noEmit`: clean · `npm run lint`: clean · `npm run build`: passes
- Smoke local (port 3001): 32 passed, 2 skipped. Run with `E2E_CLERK_USER_EMAIL=` (empty, for that one command only; `.env` unchanged), so the signed-in Ari spec skipped: the local server caps +smoke-c at 10 a day and it had used them. Ari is checked on preview, where the raised limit covers +smoke-c. (An earlier local run with the email set failed with "smoke user over today's limit".)
- Smoke on preview (SMOKE_REQUIRE_ARI=1, +smoke-c, PR #41): passed, 33 passed, 1 skipped, including the compare-layout specs and Ari's take (10.3 s)

**Verified (Lance):**

## L3: "What could go wrong on stage" pass (Sun Dec 6, 2026, W12)

**Goal:** Every empty, error and unavailable state on the public pages says it in plain words, in our voice, with one clear next step; a 404 page that matches the design; a keyboard pass and a Reduce Motion pass. Branch `l3-states`, built on `c-next` and merged with main (#39 Compare facelift came in).

**Built:**
- **One look for every state** (`StateMessage`, `PrimaryLink`, `SecondaryLink`, `TryAgainButton`): a Card (20 px radius) with a plain-words heading, one sentence, then the next step (amber primary button, then an outline link). Errors are announced (`role="alert"`).
- **404** (`src/app/not-found.tsx`, new): "We can't find that page." / "The link may be old, or the page may have moved." / **Explore programs** + **Go to the home page**. Returns HTTP 404 (checked). A retired or unknown program id keeps its own page: heading "Program not found" (the N6 spec looks for it), "It may have been retired, or the link may be old.", **See all programs**. (That page still returns HTTP 200: the existing streaming limitation.)
- **Failed to load**: a catch-all `src/app/error.tsx` (new; covers Stack, Routes, About and anything without its own page) plus the programs, program and compare error pages: "We couldn't load …" / "That's on our side. Try again in a moment." / **Try again** + a way out. The buttons use Next 16's `retry` (re-fetches), not `reset` (re-renders only), after the reviewer pointed it out. Checked against a deliberately broken database: Try again runs without a page error and, with the database still down, shows the message again.
- **Empty and unavailable**: no programs yet ("No programs to show yet." + Go to the home page); Compare with fewer than 2 programs or bad ids (keeps "Pick 2 or 3 programs to compare." and the removed-programs note; now **Choose programs** + the example link; the long example label wraps instead of widening the page); Compare unavailable ("We couldn't build this comparison."); Build my stack's programs can't load (Try again); projection unavailable (the same message plus **Try again**).
- **Ari** (`AriStatusNote`, new; UI words only): over the daily limit now also says the summary below uses the same numbers; a backup answer says "Ari couldn't answer just now, so this is a plain summary built from the same numbers. You can ask again." The headings ("Quick summary", "Backup answer (Ari is unavailable right now)", "Ari's take") and "You've used today's N Ari answers" are unchanged because the smoke specs look for them. Signed out: the Quick summary and "Sign in for Ari's full take" were already there. Ari logic, `compare/actions.ts`, numbers, projection and prisma are untouched.
- **Keyboard pass and Reduce Motion pass**: found nothing to fix. Every Tab stop on `/`, `/programs`, a program, `/compare`, `/stack`, `/routes`, `/about`, `/sign-in` and the 404 shows the 3 px focus ring (a card rings the whole card), focus leaves each page (never trapped), and with Reduce Motion on no animation changes position or size. Both are now checked by an e2e spec. I confirmed the Reduce Motion check can fail: without Reduce Motion it finds the page-enter and hero slides.

**Test changes:** none to existing assertions. New: `stateMessages` (43: plain words with no tech words or blame, a heading and a next step, the kept wording, `retry` wiring, Try again on projection-unavailable), `e2e/states.spec.ts` (6) and `e2e/keyboard-motion.spec.ts` (18). One selector in my own earlier `e2e/landing.spec.ts` (U23) was made robust: it read "the first header", but the shell briefly shows its own header while the page hydrates, so it now looks for the header that has the Programs link (it flaked once under load; reason logged).

**Verified (automated):**
- Tests first: `stateMessages` red against missing modules (38), the compare-overflow and button-wrap checks red then green, the `retry` and projection tests red then green
- vitest: 1138 passing (68 files) · tsc: clean · lint: clean · build: OK
- e2e (all, local): 56 passed, 1 skipped (N6), 1 failed: the signed-in Ari check hit the daily limit locally (the local `.env` doesn't have the raised limit). Stable over 3 full runs.
- Screenshots of every state at 390 px, no sideways scroll in any: `docs/design/references/l3/` (01 404 · 02 program not found · 03 compare with no programs · 04 compare with bad ids · 05 compare with one program · 06 stack with nothing picked · 07 programs failed to load · 08 program failed to load · 09 compare failed to load · 10 stack failed to load · 11 programs empty · 12 projection unavailable · 13 Ari over the limit · 14 Ari backup answer · 15 Ari signed out, the real Quick summary). 07 to 10 come from a local server started with a deliberately wrong database address; 11 to 14 come from a throwaway page rendering the real components (never committed), because those states can't be reached without breaking the data.
- Reviewer subagent (task text verbatim): no high. 3 mediums: (1) Try again used `reset` → fixed, `retry`; (2) no e2e for the error screens → see limitations; (3) `role="alert"` on server-rendered cards → left, see limitations. Lows below.
- Merged origin/main (#41 Ari privacy line) before the preview smoke; prompt-log conflict kept both entries; vitest 1138, tsc, lint, build clean; local e2e 56 passed, 1 failed (signed-in Ari over the local daily limit).
- Smoke on preview (SMOKE_REQUIRE_ARI=1): 57 passed, 1 skipped (N6); signed-in Ari's take (12.2 s), including the new states and keyboard/Reduce Motion specs. First preview run: the keyboard spec failed on every page because Vercel's preview-only feedback toolbar (`vercel-live-feedback`) is a Tab stop with no focus ring; the spec now ignores it (it isn't our page and isn't on production).
- Smoke on production (SMOKE_REQUIRE_ARI=1, https://reroutenav.com), merge 186dfa6 (PR #42), full run: 54 passed, 1 skipped (N6), 3 failed. The signed-in Ari check passed (Ari's take, 11.2 s). The 3 failures were the new `states.spec.ts` compare-empty tests (2) and the `/sign-in` keyboard test: the page body was Clerk's own `too_many_requests` ("Please try again in a bit") answer, i.e. Clerk rate-limited the run (58 tests, 5 workers, every page load goes through Clerk), not our pages (`curl` of `/compare` showed the new state, and `/this-page-does-not-exist` returns 404). A targeted rerun of exactly those tests with one worker (no Ari call): 4 passed. Follow-up: the smoke suite is now big enough to trip Clerk's rate limit on production; run it with fewer workers.

**Verified (Lance):**
- Dec 6: approved from 390 px state screenshots.

**Known limitations:**
- The error pages, Compare unavailable, Stack unavailable, programs empty and the Ari over-limit and backup notes are tested by rendering the words (vitest) and were checked in the browser by hand, but no e2e spec triggers them: that would need a broken database or a forced Ari failure. The screenshots show them.
- `role="alert"` on a card that arrives in the first page load (Compare unavailable, Stack unavailable) is usually not announced by screen readers; the heading is still the first thing on the page. Focus isn't moved to the message when an error page appears.
- The Ari server action's own failure message ("Ari couldn't load this comparison. Refresh the page and try again.") is unchanged because `compare/actions.ts` is off limits.
- Loading messages ("Loading programs…" etc.) are unchanged. Sign-in's own errors are Clerk's.
- The keyboard spec uses a fixed 600 ms wait before tabbing and stops at 150 Tab presses per page; the Reduce Motion spec checks animations, not hover transitions (those only run on interaction, and the lift is switched off with `motion-reduce`).
- On production the full smoke can be rate-limited by Clerk (see the production line above); the new state and keyboard specs load many pages in a minute.
- The keyboard spec ignores Vercel's preview toolbar, so it can't check that element.
- A page can briefly show the shell's own header while it hydrates (the Suspense fallback); the landing spec now allows for it.
- The 404 page and the program-not-found page differ in status (404 versus 200 for the program page, because its response has already started streaming).

## C5: Ask another AI on /compare (Sun Dec 6, 2026, W12)

**Prompt (Lane C plan, Lance approved):** On /compare, a small box "Ask another AI" with two text buttons, "Ask Claude" and "Ask ChatGPT" (no logos). Each copies a prepared question and opens claude.ai or chatgpt.com in a new tab, with a visible note about what's copied and a fallback text area if the clipboard is blocked.

The question is built on the server from the comparison:
- pay in its own units
- "X of Y got a job within 90 days" or "Not enough reports yet"
- length and area
- the Path Builder's today / Year 1 / Year 5
- "Sample data, not real opportunities."
- the fixed ask at the end

No ids, tap answers, anything personal, % or rank; 4,000 characters at most. Tests first. Don't touch Ari, `compare/actions.ts`, projection or prisma.

**What was built:**
- `src/lib/askOutside.ts` `buildOutsideQuestion(input)` (tests first, 4 red then green; the other 4 already passed against an empty stub):
  - It reads the same server-built input Ari gets (`toAriInput`, imported read-only), so its numbers are the computed ones.
  - Each program: name, Pay, Where it led, Length, Area, and "Projected earnings" ("if hired" for JOB paths) with "(projection from sample data, not a promise)".
  - A missing projection value says "not enough info".
  - Over 4,000 characters, whole lines come off the end of the facts and "(Shortened to fit.)" is added; the label and the ask always stay.
  - The demo trio's question is 1,080 characters.
- `src/components/AskOutside.tsx` (render test first, 3 red then green; 2 already passed against the stub):
  - Two real links (`target="_blank" rel="noopener noreferrer"`) to https://claude.ai/new and https://chatgpt.com/. The copy starts inside the click, so browsers allow it, and the tab opens as a normal link. No question text goes in the URL.
  - The note says what's copied, that nothing about the visitor is in it, and that the sites are run by other companies.
  - "Copied. Paste it into Claude." after copying; if copying fails, an alert and a read-only text area with the question.
  - The full question is folded under "See the question".
- `CompareView.tsx` builds the question on the server and shows the box after Ask Ari. If building it ever throws, the box is left out and the rest of the page stays.

**Tests:**
- `askOutside.test.ts` (8):
  - every number passes Ari's `allowedNumbers` / `allowedDollars` guard ("Year 1/5" treated as labels, as for Ari)
  - a hidden outcome says "Not enough reports yet" with no counts
  - no %, no ids, no ranking words
  - tap answers don't change it
  - same text every time
  - no projection line without the projection
  - the cap, with a forced-long case
- `askOutsideView.test.ts` (5): links and new-tab attributes, no images or icons, the note, the folded question, no text area at first.
- `e2e/ask-outside.spec.ts` (3, new):
  - each button copies exactly the shown question and opens claude.ai/new or chatgpt.com (both sites answered by a local stub, so no request leaves the test)
  - a blocked clipboard shows the text area with the question
  - clicks retry until the page is interactive

**Verified (automated):**
- vitest: 1108 tests across 69 files, all pass
- `npx tsc --noEmit`: clean · `npm run lint`: clean · `npm run build`: passes
- `e2e/ask-outside.spec.ts` on a local production build: 3 passed, twice
- Smoke local (port 3001, `E2E_CLERK_USER_EMAIL=` empty for that run so the signed-in Ari spec skips; Ari is checked on preview): 35 passed, 2 skipped
- `/compare` (demo trio) width at 390 px: 390
- Screenshots: `docs/design/references/c5/compare-390.png`, `compare-1280.png`, `ask-outside-box-390.png`, `ask-outside-box-1280.png`
- Smoke on preview (SMOKE_REQUIRE_ARI=1, +smoke-c, PR #43): **1 failed**, the rest passed, including the 3 ask-outside specs and Ari's take (11.4 s). The failure: `smoke.spec.ts` "share form keeps answers after an error". The validation message didn't appear within 5 s, and the page snapshot shows the button still on "Sending…" (the server action was slow to answer). C5 doesn't touch that form. That one test rerun alone against the same preview: passed 3 times out of 3. **Lance accepted it as a flake** (C5 doesn't touch that form; 3/3 reruns passed).
- After #42 (L3) merged: merged origin/main (conflicts: prompt-log, all entries kept with C5 last; `CompareView.tsx`, both new imports kept). vitest 1151 tests across 70 files; tsc and lint clean; build OK.
  - Smoke local (port 3001, signed-in Ari skipped): 58 passed, 2 skipped, 1 failed. L3's new `keyboard-motion.spec.ts` "Reduce Motion › /sign-in: nothing moves" timed out after 60 s waiting for the `/sign-in` heading (Clerk's page; C5 doesn't touch it). The two `/sign-in` keyboard-motion tests rerun alone: 2/2 passed, twice. Treated as a slow Clerk load; the preview smoke is the gate.
  - Smoke on preview after the merge (SMOKE_REQUIRE_ARI=1, +smoke-c, PR #43): passed, 60 passed, 1 skipped, including the 3 ask-outside specs and Ari's take (11.7 s)
- Smoke on production (SMOKE_REQUIRE_ARI=1, +smoke-c, https://reroutenav.com): passed, 60 passed, 1 skipped, including the 3 ask-outside specs and Ari's take (11.3 s), merge 9a0412f (PR #43).

**Verified (Lance):**
- Dec 6, approved from screenshots

**Follow-up ticket (for the tracker; the tracker isn't in this repo):**
- "share form keeps answers after an error" flaked twice (U27 run 1, C5); harden it post-Demo-Day. Both times the form's server action was slow to answer within the 5 s wait (C5: the button was still "Sending…").

**Known limitations:**
- Not everything is copied: verification counts, the most recent exit date and the stop points aren't in the question.
- The other sites open empty; the visitor pastes the question (no prefill in the URL, on purpose).
- On browsers that block the copy, the tab still opens; the text area shows when they come back to the page.
- `askOutside.ts` uses Ari's input builder read-only; if that input changes shape, this question changes with it.

## U28: Ari tradeoff length + exact months at $0 (Sun Dec 6, 2026, W12)

**Goal:** Two small Ari changes Lance approved on Dec 6: let the trade-off run one sentence longer, and have Ari state the exact months at $0 for a path. Five review rounds then tightened the "$0" count checks; every round was stricter only (nothing looser than main).

**Decisions (the two changes):**
- **Tradeoff up to 3 sentences (was 2). Length rule only.** Reason: production logs showed both real fallbacks were `too_many_sentences (tradeoff: 3 > 2)` (Lance approved, Dec 6). Summary 2, longView 2, stops 1, effort 1 unchanged. The prompt says "tradeoff": at most 3 sentences.
- **Exact count:** prompt lines: for a path with months at $0, write the exact count from zeroPayMonths ("6 months at $0"), never "a few months without pay" for a path; "Any sentence with a months-at-$0 count names its path." "A few months without pay" stays only for repeating the person's own answer. Unknown stays "not enough info".
- **Three existing assertions changed (Lance approved: his tradeoff rule change):** `checkAriAnswer.test.ts` test 32, `ariSentences.test.ts` tests 5 and 15. Each used a 3-sentence tradeoff as "too long"; under the new limit that is valid, so each now uses 4 sentences and still expects the rejection (or `tradeoff: 4 > 3`).
- Only `src/lib/ari/**` and its tests changed.

**Review rounds (each: fresh reviewer → Lance's decision → tests first, red → green):**
- **Round 2 (daac712; 9 red → green).** The reviewer found the 3rd tradeoff sentence let "hidden name. filler. unnamed pair" pass U27's carry-over rule (H1), and that "$0" counts in other wordings and in questions weren't checked per path (M1, M2). Fixes: an unnamed pair takes the most recent sentence that names a program; "N months without pay / with no pay / unpaid / N unpaid months" checked like "N months at $0"; questions get the per-path check; two test tightenings.
- **Round 3 (de8d58c; 15 red → green).** The reviewer found that cutting a verified phrase out let "forty six" read as 6 and hid made-up pairs ("7 of 6 months at $0"), and that honest unnamed questions were rejected. Fixes: count phrases use the whole number; the pair check also reads the uncut text; only questions that **name** a path get the new checks (unnamed ones behave as on main, Lance's option (a)); more wordings ("without a paycheck", "no pay for N months", "of unpaid training", "with zero pay").
- **Round 4 (a53a7d5; 6 red → green).** The reviewer found "2.6 / 0.6 / $6 unpaid months" passed (a phrase starting inside a number). Fixes: a count phrase can't start right after a digit, ".", "," or "$" (also closes main's "9.6 months at $0"); "N months before the first paycheck" is checked against the first paid month minus 1; the "names its path" prompt line.
- **Round 5, structural fix (82a34ec; 3 red → green).** The round-4 review found more holes from the same design (stacked phrases, a number not in the input in "N months before the first paycheck", "$ 6 unpaid months"). **Why the structural fix:** every hole came from cutting whole count phrases, numbers included, out of the text before the number check, so each new wording or edge case needed its own guard. Now numbers are never cut; only the verified "$0" inside "N months at $0" / "no $0 months" is removed. Every number must be in the input, as everywhere else. Tests use a made-up program (Peer Support with 8 months at $0, first pay Month 5) and first assert that their numbers really aren't allowed (9 and 0 already are, from other facts, so 13 and 4 are used).
- **Round 6, final (61535cd; 7 red → green).** The round-5 review found a question naming a path could carry "$0.90" (the "$0" was matched inside "$0.90", removed, and ".90" read as 90). Fix: "$0" counts only when it stands alone, in both patterns and the removal step. This also closes main's "$0.xx" hole in path lines, summary and tradeoff. Plus test numbering and a note on test 32.
- **Final fresh review (Lance's stop rule: only a new leak Ari could realistically write for the demo trio or seed programs stops the merge):** none found. Everything it found is on main already or contrived (below).

**Verified (automated):**
- Tests first throughout: 28 test blocks in `ariU28.test.ts` (62 cases), 44 red → green across the original change (4) and rounds 2–6 (9, 15, 6, 3, 7). No existing test changed except the 3 approved.
- vitest: 1002 passing (57 files) · tsc · lint · build OK
- Probe (126 abbreviation + hidden-outcome phrasings, every round): nothing that pre-U27 main rejects is accepted; 16 of 126 accepted.
- Local smoke without the signed-in Ari check, every round: 13 passed, 2 skipped (N6, and the Ari spec via an empty `E2E_CLERK_USER_EMAIL`, its built-in skip). The raised Ari limit for the smoke users is an allowlist in Vercel only, so locally the smoke user was over today's limit (a first local run stopped with "smoke user over today's limit"). Ari is checked on the preview instead.
- 6 live asks (demo trio, B's round-5 answer sets): original change 5 of 6; round 2: 6 of 6; round 3: 5 of 6; rounds 4, 5, 6: 6 of 6. The two fallbacks were both ask 2 with `misplaced_amount`; its inputs then passed 8 of 8 reruns, and the failing text wasn't captured.
- Smoke on preview (SMOKE_REQUIRE_ARI=1, PR #36), before the review rounds, the Ari gate: passed, 14 passed, 1 skipped (N6); signed-in Ari's take (11.3 s)

- Merged origin/main (#35, #37–#43; none touch `src/lib/ari/**`); prompt-log conflict resolved by rebuilding from main's log plus this branch's two additions (0 lines lost on either side). Rerun: vitest 1213 passing (71 files) · tsc · lint · build OK · local smoke without the Ari check 58 passed, 1 failed, 2 skipped. The failure is `landing.spec.ts` "phone (390 px) … top bar" (from main's UI work): rerun alone it passed once and failed once with `Expected: >= 52, Received: 51.999969482421875`, a sub-pixel flake, not U28.
- Smoke on preview after the merge (SMOKE_REQUIRE_ARI=1, PR #36), the Ari gate: signed-in Ari's take passed (13.5 s); 59 passed, 1 failed, 1 skipped. The failure was `states.spec.ts` "compare with bad ids and one real program" (from main's L3 work): its removed-programs line matched 2 elements. Rerun alone it passed 6 of 6 on the preview and 6 of 6 on production (main without U28), so a one-off, not U28.

**Verified (Lance):**

**Post-Demo-Day ticket (L-b):** questions and carried-over outcomes aren't covered by the hidden-outcome check. A question that names a hidden program with a pair ("Next Level Tech: did 8 of 10 get a job?") and an outcome carried across fields (a hidden program named in the summary, "8 of 10 got a job." in the tradeoff) pass, on main and here.

**Known limitations:**
- **Count wordings the guard doesn't check (medium, on main, realistic):** "pays $0 for 7 months", "5 months with no income", "5 months of training with no pay", "pays $0/month for the first 7 months". A wrong count passes when the number appears anywhere in the input. U28's exact-count prompt makes these somewhat more likely. Candidate for the post-Demo-Day ticket.
- **Misleading but checked-number sentences (low, on main):** "Eastside Culinary Collective has 9 months at $0 before it starts paying." (it first pays in Month 1) passes; a pronoun sentence can borrow the summary row's dollars or another count ("CashOut Crew pays $3,802/month today. 3 of 11 reported a job." where 3 of 11 is its left-early count). The 3rd tradeoff sentence gives these more room.
- **New fallbacks, never leaks (accepted):** honest count sentences that don't name their path; path-naming questions about pay ("Could Peer Support … pay from Month 1?"); a true count whose number isn't in the input ("4 months before the first paycheck"); some honest third tradeoff sentences after a hidden program.
- **Contrived only:** "$0k" (now matches as "$0"; no number hidden), "one and five months at $0" read as 6 (stricter elsewhere).
- Unnamed questions behave as on main, so "What happens after 5 months at $0?" with a wrong count passes (Lance's option (a)).
- The exact-count rule is a prompt line, not a guard: "a few months without pay" for a path still passes.
- Tests 24, 34, 35, 36 assert only that the answer is rejected (they were red before green, so not vacuous today).
- Nearest-name fallback ("CashOut Crew, unlike Peer Support …, has 6 unpaid months" passes), same as main.

**Commits:** bf8996c (U27 production smoke line), 6087988 (U28 change), 6c2ff0d (Log U28), 062a583 (preview smoke result), daac712 (round 2), de8d58c (round 3), a53a7d5 (round 4), 82a34ec (round 5), 61535cd (round 6), plus this log update.

## C-smoke: 2 Playwright workers against a remote site (Sun Dec 6, 2026, W12)

**Prompt:** When SMOKE_URL is a remote site (preview or production), run Playwright with 2 workers instead of 5; local runs keep the default. Also bring `docs/design/PROGRESS.md` up to date (U21 ticked, current pin rules, Phase 1 and U21–U25 and L3 status).

**Reason:** Clerk's Development rate limit tripped on the L3 production smoke (Dec 6): three tests got Clerk's own "too_many_requests" answer instead of our pages (58 tests on 5 workers, and every page load goes through Clerk). They passed on their own with one worker.

**What changed:**
- `src/lib/smokeWorkers.ts` (tests first, red against a missing module, then green): `smokeWorkers(url)` returns 2 for any remote host and `undefined` (Playwright's default, half the CPU cores, 5 on this 10-core Mac) for `localhost`, `127.0.0.1`, `::1`, no URL, or something that isn't a URL. A lookalike such as `localhost.evil.example` counts as remote. `playwright.config.ts` has `workers: smokeWorkers(process.env.SMOKE_URL)`; a test guards that line.
- `docs/design/PROGRESS.md`: phase checklist ticked (Phase 1, Phase 2 lanes, U21, L3, C5), the current key-moment pin rules replace the planned ones, a decision-log line for this change, and the open follow-ups. C5 is marked merged with its production smoke "not in the log yet" (the log has none for #43).
- Not touched: app code, tests' assertions, Ari, projection, prisma.

**Verified (automated):**
- New tests: `smokeWorkers` (6), red first, then green
- vitest: 1157 passing (71 files) · tsc: clean · lint: clean · build: OK
- Merged origin/main first (#43 C5 came in with no conflicts; #36 U28 is still open)
- Reviewer subagent (task text verbatim): no high. 3 mediums on PROGRESS.md wording (C5 "live" not proven → softened; "all merged and live" → qualified; #36 "still open" → checked with GitHub, it is open). Lows: the 5-worker default is machine-dependent (now stated), exact-match local hosts only (others just run slower), a config-wiring test (added).
- Smoke on preview (SMOKE_REQUIRE_ARI=1): "Running 61 tests using 2 workers" (the new setting at work); 60 passed, 1 skipped (N6); signed-in Ari's take (11.3 s); no Clerk rate-limit answers

**Verified (Lance):**

**Known limitations:**
- Remote runs are slower (2 workers instead of up to 5).
- Hosts like `0.0.0.0`, `foo.localhost` and LAN addresses count as remote and run with 2 workers.
- The setting only reads `SMOKE_URL`; running Playwright with `--workers` on the command line still overrides it.

## U5: Ari invite for signed-out visitors (Sun Dec 6, 2026, W12)

**Prompt:** On /compare, when someone is signed out, make the invite to Ari's full take clear and inviting: one short line on what Ari adds, plus a primary "Sign in for Ari's full take" button that returns to the same comparison. Keep the signed-out quick summary as is. Design system; no changes to Ari logic, `actions.ts`, the limit, projection or prisma.

**What was built:**
- `src/lib/ariInvite.ts` (tests first, 6 red then green across the file):
  - `ARI_INVITE_LINE` = "Sign in to get Ari's take: your answers explained in plain words."
  - `ariSignInHref(returnTo)` builds `/sign-in?redirect_url=…`. Only same-site paths come back; anything else returns to `/compare` (no open redirect).
  - `showAriInvite` is true once Clerk has loaded and the visitor is signed out. It's false while a quick summary is showing, because that answer has its own sign-in link (no duplicate link on the page). The invite comes back after Clear.
- `src/components/AriSignInInvite.tsx`: the line and a primary link (`action-lg`, amber, merged with `cn` so its text is 16 px like `<Button>`), full width on phones, side by side from `sm`.
- `AskAriPanel.tsx` shows it under the AI-explainer label, before the questions. Signed-out visitors can still ask for the quick summary, unchanged.
- It reads Clerk's `useAuth` in the browser, for display only; the server action still decides who gets Ari.
- **Lance's tweak (approved Dec 6):** signed out, the invite is the only primary (amber) button. "Ask Ari" (the quick summary) uses the outline style (`askAriButtonVariant`, tests first, 2 red then green). Signed in, or before Clerk has loaded, it stays the usual primary button. Screenshots retaken.

**Tests:**
- `ariInvite.test.ts` (8): the return link, same-site only, when the invite shows, no duplicate during the quick summary, the line, the primary link, and the Ask button's style signed out versus signed in or loading.
- New `e2e/ari-invite.spec.ts` (2), for the new invite:
  - Signed out: the line and exactly one sign-in link, whose return address decodes to this comparison's own URL; the invite link is amber and "Ask Ari" is the outline style (Lance's tweak); clicking the invite opens sign-in.
  - After the quick summary there is still one sign-in link (the summary's) and the line is hidden; after Clear the invite is back.
  - My first expectation was wrong: the page passes its own URL with commas already as `%2C`, so the link has `%252C`, the same as the existing quick-summary link. The spec now decodes it and compares.
- No existing test changed. `ari-signed-in.spec.ts` already asserts no "Sign in for Ari's full take" link when signed in, which also covers the invite.

**Verified (automated):**
- vitest: 1157 tests across 71 files, all pass
- `npx tsc --noEmit`: clean · `npm run lint`: clean · `npm run build`: passes
- Smoke local (port 3001, `E2E_CLERK_USER_EMAIL=` empty for that run; signed-in Ari checked on preview): 61 passed, 2 skipped. After the button-text fix, `ari-invite` and `smoke` specs: 5 passed.
- Screenshots (signed out): `docs/design/references/u5/compare-signed-out-390.png`, `compare-signed-out-1280.png`, `ari-invite-390.png`, `ari-invite-1280.png`
- Merged origin/main (#36 U28; prompt-log conflict, all entries kept, U5 last): vitest 1219 tests across 72 files; tsc and lint clean; build OK.
  - Smoke local (signed-in Ari skipped): 60 passed, 2 skipped, 1 failed: `keyboard-motion.spec.ts` "Tab through /sign-in" timed out after 60 s waiting for Clerk's sign-in page (U5 doesn't touch it; the same slow load as the C5 run). The two `/sign-in` tests rerun alone: 2/2 passed, twice.
- Smoke on preview (SMOKE_REQUIRE_ARI=1, +smoke-c, PR #45, after merging #36 U28): **2 failed**, every other spec passed (including both ari-invite specs). STOPPED; not rerun (Lance decides).
  - The Ari gate: `ari-signed-in.spec.ts` showed "Backup answer (Ari is unavailable right now)" after 16.7 s. U5 doesn't change Ari, and the spec's own check confirms the invite doesn't show when signed in. This head includes #36 (U28), which changed Ari's guard. The reason code is in the Vercel log (not visible here).
  - "share form keeps answers after an error" (6.0 s): the button was still "Sending…", the same slow server action Lance accepted as a flake on C5 (ticketed).
- After Lance's tweak and #44 (C-smoke) merged: merged origin/main (prompt-log conflict, all entries kept, U5 last). vitest 1227 tests across 73 files; tsc and lint clean; build OK. Smoke local (signed-in Ari skipped): 61 passed, 2 skipped.
  - Smoke on preview after the merge (SMOKE_REQUIRE_ARI=1, +smoke-c, PR #45, 2 workers): passed, 62 passed, 1 skipped, including both ari-invite specs and Ari's take (8.9 s)

**Verified (Lance):**

**Known limitations:**
- The invite appears once Clerk has loaded in the browser, so it shows a moment after the page.

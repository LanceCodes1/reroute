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

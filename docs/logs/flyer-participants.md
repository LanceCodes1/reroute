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

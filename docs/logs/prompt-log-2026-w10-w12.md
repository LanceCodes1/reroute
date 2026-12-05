# Prompt Log — Reroute

Milestone entries: what was asked, what was done, and what was verified.

## S1 — Project scaffold, shadcn/ui, and GitHub repo (2026-11-23)

**Asked:** Stand up the project foundation.

**Done:**
- Scaffolded Next.js 16 + TypeScript + Tailwind + ESLint (App Router, `src/` dir, `@/*` alias). Commit `c767a02`.
- Initialized shadcn/ui. Commit `f8006af` "Add shadcn/ui setup".
- Added `docs/planning.md`.
- Created and pushed the public GitHub repo `LanceCodes1/reroute`.

## S2 — Connect Neon Postgres with Prisma 7 (2026-11-23)

**Asked:** Connect the app to Neon Postgres through Prisma 7 with a singleton client.

**Done:**
- Prisma 7.10.1 (stable, not the 8.0.0-rc) with `prisma7.config.ts`, `prisma/schema.prisma`, and client output at `src/generated/prisma`.
- `@prisma/adapter-pg` driver adapter wired in `src/lib/prisma.ts`. The client is cached on `globalThis` outside production so dev hot reloads reuse one pool.
- `npx prisma generate` succeeded. `npx tsc --noEmit` passes.
- Connection was already proven earlier with `prisma db execute` on `SELECT 1`.
- Removed the untracked `.windsurf/` folder (Windsurf skill copies; not used).
- Added `CLAUDE.md` at the project root, importing `AGENTS.md` and `docs/planning.md`.

**Verified:** Type-check. Connection: `SELECT 1` (earlier). Not yet verified: a live query through the singleton and the test suite (no tests exist yet).

**Pending:** Commit and push after Lance's approval.

## S3 prep — Prepare for Vercel deploy (2026-11-23)

**Asked:** Get the empty app ready to deploy to Vercel.

**Done:**
- `.gitignore` now excludes `.agents/`, `.claude/skills/`, and `skills-lock.json` (local Prisma skill copies).
- `"postinstall": "prisma generate"` so Vercel (and fresh clones) build the git-ignored client in `src/generated/prisma`. Chosen over putting it in `build` because `tsc`, `next dev`, and Vitest also need the client.
- `overrides: { effect: "3.22.5" }` fixes the 3 high ReDoS findings (GHSA-7589-6fvf-x4pw). They were one chain: `effect` pinned at 3.20.0 by `@prisma/config` (Prisma CLI config loading, not the runtime client). Rejected `npm audit fix --force`: it would downgrade Prisma to 6.12.0.
- `turbopack.root` set in `next.config.ts` to silence the stray parent-folder lockfile warning.

**Verified:** `npm audit` shows 0 high; `npx prisma generate`, `npx tsc --noEmit`, and `npm run build` all pass. No test script yet, so `npm test` is skipped.

**Known and left alone:** 4 moderate `minimatch` findings (GHSA-g3hv-75wg-m249) under `shadcn` → `ts-morph`. Tooling-only; the only npm fix is a breaking `shadcn` downgrade. Revisit when shadcn updates. Re-check the `effect` override when Prisma ships a release that bumps it.

**Deployed:** Live at https://reroute-puce.vercel.app. `DATABASE_URL` is set in Vercel as a sensitive variable for Production and Preview.

## S4 — Set up Vitest (2026-11-24)

**Asked:** Minimal Vitest setup for Next.js 16 + TypeScript with the `@/*` alias; Lance writes the first test.

**Done:**
- Installed `vitest` 5.1.1. `vitest.config.mts` uses `resolve: { tsconfigPaths: true }` (native Vite) with `environment: "node"` and `include: ["src/**/*.test.ts"]`. Skipped React/jsdom/Testing Library: core logic (`formatPay`, `programOutcomes`, `comparePrograms`) is pure TypeScript. Add them when testing components.
- Initially installed `vite-tsconfig-paths` (per the Next.js guide), then removed it after Vitest reported native support.
- `npm install` failed on a peer conflict (Vitest needs `@types/node` ^22 or >=24; project had ^20). Fixed by upgrading `@types/node` to ^24 instead of `--force`.
- Added `"engines": { "node": "24.x" }` so Vercel matches local Node 24.
- Scripts: `"test": "vitest run"`, `"test:watch": "vitest"`.
- Lance wrote `src/lib/__tests__/smoke.test.ts` and watched it go red (deliberately wrong) then green.

**Verified:** `npm test` (1 passed), `npx tsc --noEmit`, and `npm run build` all pass. Audit unchanged: 4 moderate `minimatch` (see S3).

**Not yet verified:** the `@/*` alias inside a test. The smoke test doesn't import through it, so the first real test that uses `@/lib/...` will be the proof.

## F2 — formatPay (2026-11-24)

**Asked:** Build `formatPay`, the function that turns a program's pay info into the one string people see. Research how LA reentry programs state pay, decide the rules with Lance, tests first.

**Rules decided with Lance:**
- Six pay types: hourly, per_period (week, two weeks, month), total, milestone, non_cash, not_specified.
- Pay is shown in its original unit, never converted. Cents only when nonzero; commas for thousands.
- A missing or zero amount (or non_cash with no items, or per_period with no period) returns "Not specified", never "$0".
- A range shows only when max > amount; otherwise the single amount. One shared helper covers hourly, per_period, and total.
- Extras append as " + a, b", then conditions last.
- Three-state conditions: confirmed → "(conditions apply)", reported → "(conditions may apply)", unknown → nothing. Ignored for milestone, non_cash, and not_specified.
- Milestone pay always signals a conditional payout: "$1,200 total, paid in 3 milestones", or "paid in milestones" when the count is unknown ("1 milestone" in the singular).
- Blank strings in items and extras are dropped; extras are ignored on non_cash and apply to milestone.

**Tests:** 22 from the spec, then tests 23–28 added for edge cases: per_period with no period (23), max below the amount (24, 27), max equal to the amount (25, 26), milestone with an unknown count (28).

**TDD loop:** Stub returned "" → red 22/22, then 25/25 and 27/27 as edge cases were added → implementation → green. Test 28 was added red (1 failed, 27 passed), then the code was fixed to make it green. No test was weakened or changed to pass.

**Verified:** `npm test` (29 passed: 28 formatPay + smoke), `npx tsc --noEmit`, `npm run build`, and eslint on `src/lib` all pass. The `@/` alias is now proven: the formatPay tests import through `@/lib/formatPay`.

**Research note:** LA programs state pay as hourly wages with hour caps, stipends, wages plus incentives, or no amount at all. Sources disagreed and some looked stale, so no research figures went into the app; sample data stays fictional.

## F1 — Program and OutcomeReport schema + first migration (2026-11-24)

**Asked:** Design the two-table data model (Program, OutcomeReport; Clerk holds accounts, so no User table), commit the schema, then run the first migration.

**Fields decided with Lance (all recommendations chosen):**
1. **Duration:** one free-text field. No calculation uses it, and programs state length in days, hours, weeks, or months.
2. **Verification:** one field, three states (`self_reported` / `navigator_verified` / `org_confirmed`), same pattern as conditions. Participants report; orgs upgrade the label.
3. **Duplicate block now:** `reporterId` (Clerk id, null for sample data) plus `unique(programId, reporterId)`, so week 12 needs no schema change. Postgres treats nulls as distinct, so sample reports aren't blocked.
4. **Retire, never delete:** `status` active/retired plus `lastConfirmedAt`. The relation defaults to Restrict, so the database refuses to delete a program that has reports.
5. **Area field included:** browsing needs "where".
6. **Database enums for all fixed values:** the database rejects typos the same way tests guard code.

**Schema:** Program pay fields mirror formatPay's `PayInfo` (integer cents, original unit). Conditions are three-state. Seven enums: PayType, PayPeriod, ConditionsStatus, ProgramStatus, JobOutcome, ReportStatus, Verification. Index on `OutcomeReport(programId, status)` for the approved-reports lookup. Both tables default `isSample` to true.

**Migration:** `20261124225523_init_program_outcomereport`, run with `npx prisma migrate dev --name init_program_outcomereport`. Additive SQL only (7 enums, 2 tables, 1 unique index, 1 index, 1 foreign key). No reset prompt appeared.

**Direct vs pooled URL:** migrations use `DIRECT_URL` (Neon unpooled) via `prisma7.config.ts`, which falls back to `DATABASE_URL`. The app keeps the pooled `DATABASE_URL` through the `@prisma/adapter-pg` adapter.

**Commits:** schema committed first (`894a7eb`, before any migration, per the cadence rules); migration committed separately.

**Verified:** `npx prisma validate`, `npx tsc --noEmit`, and `npm test` (29 passed) all pass. A read-only count against Neon shows `Program` = 0 and `OutcomeReport` = 0, so both tables exist and are empty.

**Next:** seed fictional sample programs (labeled "Sample data"). Add `DIRECT_URL` to Vercel only if migrations ever run there; the deployed app doesn't need it.

## F3 — programOutcomes (Nov 24, 2026, W11)

**Goal:** Count outcome evidence honestly: X of Y got a job within 90 days of leaving.

**Decisions locked by Lance:**
- Approved reports only; pending and rejected are ignored completely.
- Too early (under 90 days since exit, including future dates) never enters Y, even a yes, and is checked before unknown. Exactly 90 days counts.
- Unknowns are excluded from Y, not counted as failures.
- Hidden when Y < 3. When hidden, every field except `hidden` is null, so numbers can't leak to the UI or Ari. 0 of 3 is shown.
- The verification mix and `latestExitDate` cover counted (Y) reports only.
- `isSample` is ignored (the caller filters). The function uses the `now` parameter, never the clock.

**Built:** `programOutcomes(reports, now)` in `src/lib/programOutcomes.ts`, with named constants `NINETY_DAYS_MS` and `MIN_KNOWN_REPORTS = 3`. Plain local types whose string values match the Prisma enums, so tests never need the database. It does not mutate its input, and input order doesn't matter.

**Verified:** Lance reviewed the 17 test cases and confirmed red (17 failed, 29 passed) before implementation.

**Tests:** 17 written first, red → green, no test changed (committed as `eb64841`, 46 passed). Hardening added 7 more (18–24), red first (7 failed, 46 passed), then green with no test changed. Final: 53 passed (24 programOutcomes, 28 formatPay, 1 smoke). `npx tsc --noEmit`, `npm run lint`, and `npm run build` all pass.

**Decided (hardening):** Invalid dates and unexpected enum values (status, verification, jobWithin90Days) throw, and so does an invalid `exitDate` or `now`. `now` is checked first, even with no reports. Every report is validated before the status filter, so a bad row is caught even if it is pending or rejected. Silent wrong numbers are worse than a loud error. Each message names the bad field. Tests 18–24 cover this.

**Accepted as-is:** duplicates (database constraint plus a clean seed), mixed programs (the caller filters), `tooEarlyCount` null when hidden (revisit at F6 if needed), and a new `Date` returned for `latestExitDate`.

**Next:** F4 seed.

**Revisit:** F6: if programOutcomes throws, show a clear error state for that program instead of crashing the page.

## F4 — Sample seed data (Nov 24, 2026, W11)

**Goal:** 10 fictional sample programs and 84 reports that show every pay type and every outcome state, so the demo can compare a flashy trap (CashOut Crew, 2 of 11) against strong paths (Gold Coast Solar, 8 of 10; Big Rig, 6 of 7, with no cash).

**Decisions (Lance):**
- 10 programs with flyer-style hooks and pay ranges real LA flyers use.
- Made-up orgs in real LA areas (invented `orgName` values, kept by Lance).
- Fixed UTC dates, spread across 2026-02-01 to 2026-07-31 (matured) and 2026-10-15 to 2026-11-15 (too early).
- The Dec 18 test is a stability check: the too-early exits are still under 90 days old on Dec 18, so demo numbers don't shift before demo day.
- Upsert by fixed id (programs first, then reports), no deletes. The seed runs on the direct URL (`DIRECT_URL`), like migrations.
- Seed data is tested without the database.

**Built:** `src/data/seedData.ts` (10 programs, 84 reports, typed from the generated Prisma models), `prisma/seed.ts`, and `migrations.seed: "tsx prisma/seed.ts"` in `prisma7.config.ts`. Added `tsx` as a dev dependency. Run on demand with `npx prisma db seed`; Prisma 7 does not seed automatically after migrations.

**Verified:** 25 seed tests red → green, no test changed; the 10 pay strings were reviewed by Lance; read-only database counts after seeding: 10 programs, 84 reports, all `isSample`. `npx tsc --noEmit`, `npm run lint`, and `npm run build` pass; 78 tests pass.

**Caution:** Don't re-run the seed after week-12 editing exists: it resets sample rows to the seed values. Rows removed from the seed data must be deleted from the database by hand.

**Revisit at F6:** show CashOut Crew's conditions note ("Top rate requires perfect weekly attendance") on the detail page.

**Next:** S5 spike (one outcome count from the database).

## S5 — Spike: live outcome count from the database (Nov 24, 2026, W11)

**Goal:** Prove the full path works in production: database → `programOutcomes` → page.

**Decisions:**
- A temporary `/spike` page (`src/app/spike/page.tsx`), deleted at F5.
- Request-time rendering. The project has `cacheComponents` on, where `export const dynamic = "force-dynamic"` is removed (per the bundled Next.js migration guide). Instead the page awaits `connection()` inside a `<Suspense>` boundary, so the build never touches the database or the clock (`new Date()` can't run at prerender). The route shows as ◐ (partial prerender), not ƒ.
- Uses the `prisma` singleton to load `prog-gold-coast-solar` with its reports, maps rows to `OutcomeInput`, and calls `programOutcomes(reports, new Date())`. The page only prints what the function returns.
- No new tests (throwaway page).

**Verified locally:** `npx tsc --noEmit`, `npm run lint`, `npm test` (78 passed), and `npm run build` pass; `/spike` builds as ◐, not ○. `npm run dev`: `localhost:3000/spike` returned 200 and showed "Gold Coast Solar Fellowship", "8 of 10 reported a job within 90 days of leaving", and "Sample data, not real opportunities." The dev log showed no warnings.

**Verified live on Vercel:** `https://reroute-puce.vercel.app/spike` shows 8 of 10 (confirmed by Lance).

## C1 — comparePrograms (Nov 24, 2026, W11)

**Goal:** Line up 2–3 programs row by row (pay first) so the core decision is visible, without ranking them.

**Decisions (Lance):**
- Rows in this order: pay → outcome → verification → duration → area. Row keys only; the UI owns the display labels.
- No new "thin" cutoff: hidden comes from `programOutcomes`, and `anyHidden` flags the comparison.
- Fewer than 2, more than 3, or a duplicate id throws with a clear message.
- Columns stay in input order. No score, rank, "best", or percentage anywhere.
- Status and `isSample` are ignored (the caller filters).
- Missing or blank duration and area show "Not listed"; pay keeps `formatPay`'s "Not specified".
- `programOutcomes` errors propagate (bad data stays loud). Input is not mutated.

**Built:** `comparePrograms(programs, now)` in `src/lib/comparePrograms.ts`. It reuses `formatPay` and `programOutcomes`, so every number and pay string comes from tested code. `CompareInput` is a type-only pick of the Prisma `Program` fields plus `reports`.

**Verified:** Lance reviewed the 15 test cases; red was 15 failed / 78 passed before implementation. Test 15 locks the demo trio (CashOut Crew 2 of 11, Gold Coast Solar 8 of 10, Big Rig 6 of 7). Green: 93 passed (15 new), no test changed. `npx tsc --noEmit`, `npm run lint`, and `npm run build` pass.

**Note:** Test 12 scans the whole result, including program names, so a real program named with "best", "rank", or "score" would need that test revisited (a logged reason is required to change it).

**Accepted as-is:** trimmed duration and area; an empty string shows "Not listed"; the count guard runs before the duplicate guard; headers carry id, name, and orgName only; error wording is unpinned beyond a few fragments; an invalid `now` throws via `programOutcomes`.

**Revisit at C2:** if any program has bad data, the whole comparison throws, so the compare screen needs a clear error state instead of a crash.

**Next:** M1 visual direction, then F5 home page.

## M1 — Visual direction, part 1: theme and fonts (Nov 28, 2026, W11)

**Goal:** One visual system that fits Reroute's users: readable on cheap phones in daylight, cinematic on the landing page.

**Decisions (Lance):**
- "Night drive" direction: a dark cinematic landing and a light app. Built in tweakcn, starting from the Darkmatter preset.
- Two action colors, one job each: amber is the main action, teal is the supporting action.
- Light: primary `#B45309` and secondary `#0F766E`, darkened so white text passes 4.5:1 contrast. Page `#F7F5F0`, card `#FFFFFF`.
- Dark: primary `#F5B83D` and secondary `#2EC4B6`, with dark text. Page `#0F1419`, card `#161D24`.
- Fonts: Atkinson Hyperlegible Next for body (built by the Braille Institute for readability; slashed zero, so 0 and O can't be confused), Atkinson Hyperlegible Mono for mono, Space Grotesk for headings.
- Radius `0.75rem` on shadcn's own scale.
- Rule: outcome numbers never get color coding (no green or red). Evidence uses one neutral color, matching the no-score rule in `comparePrograms`. Enforced in components, not in the theme.

**Note on color format:** `src/app/globals.css` stores the tweakcn export's oklch values. The hex values above are the design targets from the brief.

**Fixes over the export:**
- Focus ring matches primary in both modes (`--ring` and `--sidebar-ring`).
- Dark destructive changed from teal-gray to red, with dark foreground text.
- Dark popover matches the card.
- Mono fallback is `ui-monospace, monospace`.
- Font variables renamed (`--font-atkinson-sans`, `--font-atkinson-mono`, `--font-space-grotesk`) so `next/font` and the theme don't collide.

**Accepted as-is:** the `next/font` fallback warning for both Atkinson fonts ("Failed to find font override values"). Small first-load text shift.

**Verified:** `npx tsc --noEmit`, `npm run lint` and `npm run build` pass. Lance ran `npm test` (93 passed) and checked `/spike` in the browser: off-white page, Atkinson text with slashed zeros.

**Changed files:** `src/app/globals.css`, `src/app/layout.tsx`, `docs/design/tweakcn-export.css` (reference only, never imported).

**Next:** M1 part 2, motion rules and reduce-motion support.

## M1 — Visual direction, part 2: motion rules (Nov 28, 2026, W11)

**Goal:** Motion that explains, never decorates, and never harms motion-sensitive users.

**Rules (Lance approved), recorded in `docs/design/motion.md`:**
1. Purpose only: route lines on the landing, the evidence reveal on compare, smooth page changes. No decorative motion.
2. Durations: fast 150ms (tap and hover), base 250ms (panels and pages), hero 800ms max. Ease-out.
3. Animate transform and opacity only. No width, height, or blur animation.
4. Respect Reduce Motion: no movement, only fades or instant changes.
5. The real number is always in the HTML from the start; a count-up is visual only. Motion never implies a ranking.
6. No looping animation inside the app. The landing hero may loop gently, but it pauses off screen and under Reduce Motion.

**Built:**
- `motion` 14.14.0 installed (approved).
- `src/lib/motion.ts`: `DURATION` (fast 0.15, base 0.25, hero 0.8 seconds) and `EASE_OUT`.
- `src/components/motion-provider.tsx`: wraps children in `MotionConfig reducedMotion="user"`, so Motion follows the device's Reduce Motion setting (Motion's default is "never").
- `src/app/layout.tsx`: `MotionProvider` wraps `{children}` inside `<body>`. Nothing else in the layout changed.
- `src/app/globals.css`: a `prefers-reduced-motion` safety net at the end of `@layer base` (WCAG technique C39).

**Verified:** `npx tsc --noEmit`, `npm run lint` and `npm run build` pass; `/spike` still builds as ◐. `npm test` passes (93). Lance ran `npm test` and `npm run dev`.

**Honest limit:** No animations exist yet, so the real Reduce Motion check happens at M3/M4, when the first animated screens land.

**Audit:** unchanged (4 moderate). `motion` added no findings.

**Next:** F5 home page.

## F5 — Program list (Nov 28, 2026, W11)

**Asked:** Task F5, the program list as the home page. Goal: list every active program with pay and outcome evidence, with the sample-data label, an empty state, and an error state.

**Decisions (Lance):**
- The list lives at `/programs`. `/` redirects there until M3.
- Order is A→Z by name. No ranking.
- Each card shows name, org, area, pay, and outcome.
- Active programs only. All reports are passed to `programOutcomes`.
- If one program fails, only its card shows "Outcome data unavailable". The rest of the page renders.
- The page has its own `error.tsx` with a retry button.
- The outcome line is the same size and weight as the pay line, so evidence gets equal billing.
- Program names stay amber until F6 makes them links.

**Done:**
- Tests first: `toProgramCard` got 9 cases written against a throwing stub. 9 red, then implemented, then 9 green. No test was changed.
- Full suite: 102 passing.
- `/programs` page, `ProgramCard` component, `programs/error.tsx`, layout title and description, and the spike page removed.
- `/` redirect moved to `next.config.ts` as a temporary 307 redirect after `redirect()` in `page.tsx` logged a prerender error with `cacheComponents`.

**Issues fixed along the way:**
- `redirect()` in `page.tsx` logged a prerender error with `cacheComponents` on. Fixed by moving the redirect to `next.config.ts`.
- Claude Code pushed the first commit to a new branch instead of `main`. Lance adopted branch-per-task with a PR as the rule, now in CLAUDE.md.

**Verified (Lance):**
- `npm test`: 102 passing.
- `npm run dev`: 10 cards, sorted A→Z, with correct counts. The sample-data banner and page title show. One column on a narrow window. `/` lands on `/programs` after a restart, with no redirect error.
- Vercel preview for `94f8337`: loads all 10 cards from Neon.

**Commits:** `0c017e2`, `7fb1cf1`, `838fe94`, `94f8337`.

**Open:**
- F6 turns program names into links.
- Revisit the error-state wording at L3.

**Next:** merge the PR to `main`, check the live site, then start F6 (program detail page).

## F6 — Program detail (Mon Nov 30, 2026, W12)

**Goal:** `/programs/[id]` shows pay, outcome evidence, and the last confirmed date, built from tested helpers.

**Key prompts:**
- The step-3 page prompt: page, not-found page, error page, `ProgramDetail` component, and F5 card names turned into links.
- The soft-404 decision.
- The info-link check.

**What worked:**
- The page uses `toProgramDetail` only. There is no counting in the page.
- The build stays partial prerender.
- The spec wording matched on the first pass.

**What I changed and why:**
- Accepted HTTP 200 on not-found. The route streams, and Next adds `noindex`. Revisit at L6.
- Deferred proof of the info link to N2. No seed program has a URL, by design.

**What I verified and how:**
- Lance ran `npm test`: 121 passed, 8 files.
- Lance checked in dev:
  - CashOut Crew shows its note and 2 of 11.
  - Community Health Worker shows 7 navigator-verified and 3 unknown.
  - Next Level Tech shows the hidden message.
  - Studio Crew shows "Participants reported…".
  - Last confirmed reads Nov 1, 2026.
  - `/programs/nope` shows "Program not found" with a back link.
  - Narrow window: list and detail stack to one column, nothing overflows.
  - Program names: amber, underline on hover, visible focus ring on Tab.
- Claude Code checked a production build with curl: `/programs/nope` returns 200 with `<meta name="robots" content="noindex">`; a real program has no robots meta.
- Lance checked the Vercel preview (`7da6d2e`): list names link through, CashOut shows 2 of 11, `/programs/nope` shows not found.

**Tests:** no new tests this step (UI only). Helpers were tested first in `c05e5be` and `a733727`. Suite: 121 passing.

**Commits:** `c05e5be`, `a733727`, `6c928e1`, `7da6d2e`, `ed18363`, plus this one.

**Decisions locked:**
- Soft 404 accepted for now; revisit at L6.
- Program link plan for N2/N3: link required (or navigator marks "No link found"), https only, seed gets example.org links, navigator confirm checks the link matches the org, and "No program link listed. Ask for one before you sign up." shows when missing.

**Open questions:** none for F6.

**Next:** Lance skims PR #2 Files changed → merge → confirm production deploy → F6 Done → C2 compare screen.

## C2 — Compare screen (Mon Nov 30, 2026, W12)

**Goal:** Pick 2–3 programs and see them side by side, pay first, no score.

**Decisions:**
- The URL holds the selection: `/compare?ids=a,b,c`.
- Pick order is kept and never sorted.
- Layout is row by row on mobile and columns on `md+`.
- Bad ids are dropped with a note.
- More than 3 keeps the first 3, with a note.
- Fewer than 2 shows "Pick 2 or 3" and a link to the demo trio.
- One bad program shows "Comparison unavailable" (the C1 rule is kept).
- The empty state shows the notes that apply.
- The view has "← All programs".
- The sticky bar shows from the 1st pick and lines up with the list. This changed after Lance nearly missed it at the bottom left.

**Tests first:**
- `parseCompareIds` (11)
- `matchSelection` (5)
- `formatSourceLine` (6)
- `comparePick` (8)
- Suite: 151 passing, 12 files.

**Verified (Lance):**
- `npm test`: 151 passing.
- Dev: all compare URLs checked (trio, missing id, 4 ids, 1 id, none). The picker passed all 6 checks, and the bar is aligned with the list.
- Live: `/compare` demo trio returns 200, and `/programs` shows 10 Compare checkboxes (Claude Code checked with curl after the deploy).

**Commits:** `f2399ae`, `46af16b`, `e7c6f59`, `0c1b36d`, `a8466c5`, `72778f4`, plus this one.

## End of day — Mon Nov 30, 2026 (W12)

**Shipped:** F6 detail page and C2 compare + picker. Both are merged and live.

**Tests:** 151 passing across 12 files.

**Tracker:** 19 of 61 tasks (31%), floor 72%.

**Open items:**
- Soft 404 on unknown program ids (L6).
- "Comparison unavailable" and DB-down paths not yet exercised (L3).
- Program link plan (N2/N3).

**Next:** C3–C5 (Ari contract, backup answer, Ask Ari panel) as one feature, using Opus and plan mode.

## C3–C5 — Ask Ari (Tue Dec 1, 2026, W12)

**Goal:** Ari explains the selected programs in plain words. The server owns every number, and a backup answer shows whenever Ari can't answer.

**Decisions** (full list in `docs/specs/c3-ari.md`):
- Ari gets only `toAriInput(comparison)`, which the server rebuilds from the ids. Numbers from the browser are never trusted.
- "Your situation" note: optional, trimmed, max 300 characters, never stored or logged.
- `checkAriAnswer` runs 7 rules in a fixed order: invalid_json → bad_shape → program_ids → empty_text/too_many_sentences → unknown_number → banned_word → hidden_outcome.
- The backup answer is built from templates only (no AI) and passes the same checker.
- askAri falls back on: no key, a throw, a 10 s timeout, or any checker rejection.
- Real client: @anthropic-ai/sdk, `ARI_MODEL` (default `claude-sonnet-5-5`), max_tokens 1000, effort low, JSON schema output, no SDK retries.
- `loadComparison` is shared by `/compare` and the server action.
- Test 22 changed (the input only): "80%" became "90%", because 80 hit unknown_number before banned_word. The expected result (banned_word) is the same. Logged in `680a704`.
- Ari can state which programs pay cash and how, as a fact, never as a pick. That's already the behavior, so no code change. The scope.md line gets reworded at polish.

**Tests first:**
- `toAriInput` / `allowedNumbers`
- `checkAriAnswer` (red against a throwing stub, then green)
- `fallbackAnswer`
- `askAri` with a stand-in client
- Suite: 202 passing, 16 files (up from 151).

**Self-check (Claude Code):** vitest 202 passing, tsc clean, lint clean, build OK. The build gives 2 font-fallback warnings for Atkinson Hyperlegible, which were already there before this branch.

**Verified (Lance):**
- Dev: Ask Ari on the demo trio gives "Ari's take" in about 5s, with the same numbers as the table and no picking.
- Dev: a situation note changed the framing, not the numbers.
- Dev: hidden pair (Next Level + Gold Coast): Next Level shows no outcome numbers.
- Dev: the narrow window stacks cleanly; the loading state shows.
- Backup path: checked by Claude Code on a production build (ARI_MODEL=not-a-model).
- Preview (Lance): Ari's take on the Vercel preview; numbers match. Live (Lance): Ari's take on production.

**Known limitations:**
- No rate limit, and every click is one model call (no caching).
- The note can attempt prompt injection. The checker guards facts and banned words, not tone.
- Number words above twenty aren't caught.
- No streaming, so the backup can take up to 10 s to appear.

**Commits:** `21d7843`, `b4f6562`, `82599a1`, `680a704`, `c30e774`, `e1c5b37`, `37e861c`, `6eab33c`, plus this one.

## chore-smoke: Autopilot checks (Tue Dec 1, 2026, W12)

**Goal:** Every PR gets the same automated checks, including a browser smoke test of the demo path. Reports from Claude Code are flags only, and merging waits for "ship it."

**Decisions:**
- Playwright smoke test in `e2e/smoke.spec.ts`, outside Vitest's `src/**/*.test.ts` pattern. `npm run smoke` runs it.
- The test walks the demo path: `/programs` → pick CashOut Crew, Gold Coast Solar Fellowship and Big Rig Academy → Compare → → the outcome row shows "2 of 11", "8 of 10" and "6 of 7" → Ask Ari → within 20 s the answer is titled "Ari's take" or "Backup answer…".
- `SMOKE_URL` sets the target (default `http://localhost:3000`). `SMOKE_REQUIRE_ARI=1` makes a backup answer fail the run.
- The compare screen has no `<table>` element (it's built from grid sections), so the counts are checked in the "Where it led" row.
- Vercel previews sit behind Vercel Authentication (302 to the SSO login). The test sends `x-vercel-protection-bypass` only when `VERCEL_AUTOMATION_BYPASS_SECRET` is set. `playwright.config.ts` loads `.env` (`dotenv/config`), so the secret lives there, never in the repo.
- `/ship-pr` rewritten: local checks + local smoke → draft log → (OK) commit, PR, `@codex review` → wait for the Vercel preview, smoke it with Ari required → flags-only report → on "ship it": merge, production deploy, smoke production.
- CLAUDE.md: "Reports are flags only. Merge only after Lance says 'ship it'."
- No app code changed.

**Verified (automated):**
- vitest: 202 passing, 16 files (no change; `e2e/` isn't picked up)
- tsc: clean · lint: clean · build: OK (same 2 font-fallback warnings as before)
- Smoke, local production build: passed ("Ari's take", about 6 s)
- Smoke with `ARI_MODEL=not-a-model`: passes normally and fails with `SMOKE_REQUIRE_ARI=1`, saying "backup answer showed"
- Smoke on preview (SMOKE_REQUIRE_ARI=1): passed, Ari's take (9 s)

**Verified (Lance):**

**Known limitations:**
- One happy path only, and it depends on the sample data counts staying as they are.
- With `SMOKE_REQUIRE_ARI=1`, each run makes one real model call.
- The preview URL is built from the branch name. Vercel shortens very long branch names, which would break it.

**Commits:** `a396987`, `99df8cd`, plus this one.

## ari-clear: Clear / ask again (Tue Dec 1, 2026, W12)

**Goal:** After Ari answers, the user can wipe the answer and start over, and can jump back to program selection from the comparison.

**Decisions:**
- "Clear" (secondary button) sits beside the answer heading. It hides the answer and empties the note, so the panel looks like it did before asking.
- Clear works by remembering which result was dismissed, since `useActionState` can't be reset. Each new ask returns a fresh result, so it shows again.
- The submit button reads "Ask Ari again" while an answer is showing, and "Ask Ari" otherwise. Asking again with a new note was already working and is unchanged.
- "← Change programs" link to `/programs` sits under the comparison, above the Ask Ari panel.
- Smoke test extended: after "Ari's take", click Clear → the answer heading is gone.
- No schema, server, or Ari contract changes.

**Verified (automated):**
- vitest: 202 passing, 16 files (no new unit tests; UI only)
- tsc: clean · lint: clean · build: OK
- Smoke, local production build: passed, Ari's take, including the Clear step (6.4 s)
- Smoke on preview (SMOKE_REQUIRE_ARI=1): passed, Ari's take, including Clear (8 s)

**Verified (Lance):**

**Known limitations:**
- Clear hides the answer on the client. The server isn't told, and nothing was saved anyway.
- Clear is checked only on the happy path. The backup-answer case uses the same code but isn't covered.

**Commits:** see `git log main..ari-clear`.

## M3: Landing page (Tue Dec 1, 2026, W12)

**Goal:** "/" becomes a real landing page instead of a redirect. It explains Reroute in one dark "Night drive" screen and sends people into the browse → compare → Ask Ari path.

**Decisions:**
- Removed the temporary `/` → `/programs` redirect from `next.config.ts`.
- `src/app/page.tsx` is a static server component with no database read and no client JS. A `.dark` wrapper scopes the dark tokens to this screen; `<body>` stays light.
- Hero: H1 "See where paid programs actually lead.", the subhead, an amber "Browse programs" button (`buttonVariants` on a `next/link`) → `/programs`, and "See an example comparison" → `/compare?ids=prog-cashout-crew,prog-gold-coast-solar,prog-big-rig-academy`.
- Three points as a list: "Pay first, outcomes right next to it." / "No scores. You decide." / "Ask Ari to explain the numbers in plain words."
- Placeholder art: `.night-road` in `globals.css`. A gradient sky, an amber road edge and a dashed amber centre line, drawn with `clip-path` trapezoids. It's decorative (`aria-hidden`), has no images and doesn't move. M2 art replaces it. (A first try with a 3D `rotateX` road pushed most of the road out of frame, so I switched to flat trapezoids.)
- Motion: the hero fades up once (800 ms, opacity + translateY, ease-out), using values that match `DURATION.hero`/`EASE_OUT` in `src/lib/motion.ts`. It's done in CSS instead of Motion. The rule sits inside `@media (prefers-reduced-motion: no-preference)`, so with Reduce Motion on nothing moves at all, not even a fade, and the HTML never starts hidden.
- "Sample data, not real opportunities." label and the footer "Built by Lance Gonzalez · Next Chapter Fall '26".
- Smoke now starts at `/`, checks the h1, clicks "Browse programs", expects `/programs`, then runs the existing path unchanged.

**Verified (automated):**
- vitest: 202 passing, 16 files (no change)
- tsc: clean · lint: clean · build: OK, `/` is static (○); same 2 font-fallback warnings as before
- Contrast on the dark tokens: foreground/background 17.0:1, muted/background 5.2:1, button text on amber 9.8:1, amber on background 10.4:1
- One `<h1>`. Both link hrefs, the label and the footer are in the server HTML.
- Reduce Motion (Playwright emulation): hero `animation-name` is `none`; normal: `hero-rise`
- Screenshots checked at 390 px and 1280 px
- Smoke, local production build on port 3001: passed (about 8 s)
- Smoke on preview (SMOKE_REQUIRE_ARI=1): passed, Ari's take (10 s)
- After merging main (ari-clear): `prompt-log.md` conflict resolved by keeping both entries; `smoke.spec.ts` merged cleanly with the landing start and the Clear step. vitest 202, tsc, lint and build clean. Smoke on 3001: passed (8 s). Smoke on preview (SMOKE_REQUIRE_ARI=1): passed, Ari's take, including Clear (9 s)
- Smoke on production after merge (https://reroute-puce.vercel.app, SMOKE_REQUIRE_ARI=1, Tue Dec 1, 2026): passed, landing → browse → compare trio → Ask Ari, Ari's take (10.6 s)

**Verified (Lance):**

**Known limitations:**
- Placeholder art only, until M2.
- `<body>` stays light, so iOS overscroll can show a light edge around the dark landing.
- The smoke now also depends on the "Browse programs" link text and the h1 wording.

**Commits:** `ef6bcee`, plus this one.

## N1: Clerk navigator sign-in (Tue Dec 1, 2026, W12)

**Goal:** Navigators can sign in with Clerk. `/navigator` shows a different screen for signed-out people, signed-in people without the role, and navigators. Public pages stay public.

**Decisions:**
- `@clerk/nextjs` 7.10.11. Its peer ranges cover Next 16.4.6 and React 19.3.0.
- Clerk runs from `src/proxy.ts` (Next 16's name for middleware), matching only `/navigator` and `/sign-in`. It blocks nothing. `/`, `/programs`, `/programs/[id]`, `/compare` and Ask Ari never pass through it.
- `ClerkProvider` sits in the root layout without `dynamic`, so it reads no request data and `/` stays static (○).
- cacheComponents conflict found in the build: `<SignIn>` calls `usePathname()`, so it's wrapped in `<Suspense>`. The `/navigator` session read also sits inside `<Suspense>`.
- The role lives in Clerk `publicMetadata.role` and is checked only on the server: `auth()` for signed-in, then `currentUser()` → `isNavigator(publicMetadata)`. The default session token doesn't carry publicMetadata, so this costs one Clerk API call per `/navigator` visit.
- `isNavigator` is strict. Only a plain object whose own `role` is exactly `"navigator"` passes. Casing, whitespace, arrays, non-string roles and inherited properties all fail.
- `/sign-in` sends people to `/navigator` after sign-in. "Navigator sign-in" link in the landing footer.
- New smoke `e2e/navigator.spec.ts`: footer link → signed-out `/navigator` shows the sign-in prompt and no dashboard.

**Verified (automated):**
- isNavigator: 13 tests, red against a stub first, then green
- vitest: 215 passing, 17 files · tsc: clean · lint: clean · build: OK, `/` still static
- curl on the local production build: `/`, `/programs`, `/navigator`, `/sign-in` all 200. No Clerk headers on `/programs`; `/navigator` reports `signed-out`
- Proxy matcher check: Clerk runs on `/sign-in`, `/sign-in/sso-callback`, `/sign-in/factor-one` and `/sign-in/a/b`. It doesn't run on `/programs`, `/compare` or `/sign-inx`. Smoke reran after: both passed
- Smoke on the local production build (3000, `npm run smoke`): both specs passed (navigator 0.4 s, demo path 7.9 s)
- Screenshots: Clerk sign-in card renders; `/navigator` signed-out at 390 px
- Smoke on preview (SMOKE_REQUIRE_ARI=1): passed, both specs. Signed-out navigator prompt (3.1 s); demo path with Ari's take, including Clear (9.9 s)
- Smoke on production after merge 5bf3ecb (https://reroute-puce.vercel.app, SMOKE_REQUIRE_ARI=1): passed, 2/2. Navigator prompt (1.5 s); demo path with Ari's take (11.8 s)

**Verified (Lance):**
- On preview: signed in with Google → "You don't have navigator access"
- Set `{"role":"navigator"}` in Clerk (Development) → reload showed the Dashboard

**Known limitations:**
- The Clerk keys are for a development instance (the sign-in card says "Development mode").
- Anyone can create a Clerk account. They only get "You don't have navigator access."
- The signed-in states (no role, navigator) aren't in smoke. Lance checks them by hand after setting his role.
- npm audit: 1 critical, `cross-spawn` 7.0.6 (command injection on Windows batch files, GHSA-ghv9-86vm-4v8m), via eslint, prisma and shadcn. It was there before Clerk. Not fixed here; no `--force`.

**Commits:** `0270901`, `04d99e1`, `e0685e9`, `998e1ce`, plus this one.

## Dec 2, W12 Wed — Decision: switched to 3 parallel lanes (git worktrees)

**Decision:** Work now runs in 3 parallel lanes, each in its own git worktree:
- **A = core** (N1b, N4, N5). The only lane that changes the schema.
- **B = N2** navigator forms.
- **C = R1–R2** sample routes.

A fresh reviewer subagent checks each PR, so Lance reviews flags, schema SQL and previews only. Tests first are still required for permissions and approval.

**Why:** About 5 build days left, and the core is already covered by tests.

**Tracker:** N1 → Done, N1b row added.

## N2: Navigator program add/edit forms (Wed Dec 2, 2026, W12)

**Goal:** Navigators can list, add and edit programs at /navigator, with server-side validation and a server-side role check on every write.

**Decisions:**
- Core logic tests-first, red→green, one commit each: `validateProgramInput` (19 tests) and `createProgram`/`updateProgram` (9 tests, stand-in auth).
- `createProgram`/`updateProgram` check the role first, before validation or any DB call. An auth lookup error also refuses.
- Server actions (`src/app/navigator/actions.ts`) re-read the role from Clerk on every call, so direct calls are checked too.
- The /navigator, /navigator/programs/new and /navigator/programs/[id]/edit pages also check the role on the server before rendering.
- Pay is entered in dollars and stored as integer cents. Fields that don't apply to the chosen pay type are cleared.
- Retire and confirm are not in this task. `status`, `lastConfirmedAt` and `isSample` are untouched or forced true.
- No schema change. Ari, compare, proxy.ts, root layout and landing page are untouched.
- Fresh reviewer subagent: no high flags. Medium: selects reset after a failed save (fixed by making them controlled) and pay fields unmount when the type changes (not fixed).
- Bug found by Lance on preview: selects showed the first option after a failed save (React 19 form reset). Reproduced with a temporary Playwright check (red), fixed by remounting the form per result (green); temp page deleted.

**Verified (automated):**
- vitest: 243 tests across 19 files, all pass
- `npx tsc --noEmit`: clean
- `npm run lint`: clean
- `npm run build`: passes
- Smoke on localhost:3001: 2 passed
- Smoke on preview (SMOKE_REQUIRE_ARI=1): passed, Ari's take (9.8 s)
- Smoke on production (SMOKE_REQUIRE_ARI=1): passed, 2/2 (navigator 2.6 s; demo path with Ari 9.4 s), merge commit `67ae957`

**Verified (Lance):**
- On preview, signed in as navigator: empty submit shows field errors; "20 to 22" in pay amount is rejected; after a failed save the Hourly selection and $20 stayed (bug fix confirmed).
- Added "TEST – Sample" (Test Org, $20/hr) → "Program added." and it appeared in the list; edited it to $22 at phone width → "Program saved."
- Signed out of Clerk: /navigator/programs/new returns 404.

**Known limitations:**
- Previews use the same database as production, so a program added on the preview shows on the live /programs page.
- Signed-in add/edit flows are not in smoke. They need a navigator login, so Lance checks them by hand on the preview.
- Pay fields unmount when the pay type changes, so typed values are lost if the type is switched.
- A pay range with equal low and high ($18.00–$18.00) is accepted.
- No retire or confirm control yet.
- No "TEST – …" programs were created during this task, so nothing needs cleanup.

**Commits:** `de70a63`, `d0694a2`, `6bcaa49`, `ecdadc7`, `1417111`, plus this one.

## R1 + R2: Sample routes and /routes screen

**Built:**
- `routeSummary(route)`: total earned, months with no income, ending (job / no job / still in training). Tests written first and watched failing (13), then green. Invalid income counts as $0 and is reported in `invalidMonths`.
- Three fictional routes in `src/lib/routes/sampleRoutes.ts` (no database): Tomas Reyes (stipend chaser), Denise Carter (slow and steady), Andre Whitfield (smart stacker). Program ids come from the seed.
- `/routes`: three routes side by side (stacked on phones), neutral-color month strip on one shared scale, totals from `routeSummary`, "Sample data — fictional routes." label. No ranking, no green/red, no animation.

**Test change (Lance approved):** my first `sampleRoutes.test.ts` had totals I added up wrong by hand in the plan. Corrected to what the data gives: chaser $16,100 with 6 no-income months, stacker $37,800. The route data did not change. The test was new in this task, and the correction was made after asking Lance.

**Verified (automated):**
- routeSummary: 13 tests, red against a stub first, then green. sampleRoutes data tests: 6
- vitest: 234 passing (19 files) · tsc: clean · lint: clean · build: OK, `/routes` static (○)
- curl on the dev server (3002): `/routes` 200, with the label, the top sentence, all three names, and totals $16,100 / $36,600 / $37,800
- Smoke on the local production build (3000, `npm run smoke`): both specs passed (navigator 0.4 s, demo path 7.4 s)
- Fresh-reviewer subagent on `git diff main...HEAD`: no high or medium flags. Low flags are listed below.
- Smoke on preview (SMOKE_REQUIRE_ARI=1): passed, both specs; demo path with Ari (10.8 s). The smoke does not visit `/routes`.

**Verified (Lance):**

**Review flags (low):**
- `dollars()` in RoutesView prints raw invalid income ("$NaN") in the month list. The summary treats it as $0. The sample data is valid.
- The page label is "Sample data — fictional routes." as the brief says. scope.md names "Sample data, not real opportunities." for every screen.
- routeSummary doesn't detect duplicate `month` values.
- The personal names are plausible real names. The UI labels each "(fictional)".

**Known limitations:**
- Nothing links to `/routes` yet (layout, landing and compare are off-limits in this lane).
- Income amounts are illustrative route data, not computed from program pay.

Smoke on production (SMOKE_REQUIRE_ARI=1): passed 2/2, Ari's take (9.2 s); /routes 200 (merge 089510e).

## nav-links: Site header and nav links (Wed Dec 2, 2026, W12)

**Built:**
- Site header in the root layout: Reroute wordmark → /, Programs, Compare example, Routes, Sign in / Sign out. It wraps to two rows on phones. The header is a server component. Only `AuthLink` is client-side, using Clerk's `useAuth`, so `/` stays static.
- "See three sample routes" link on the landing page and under the compare view.
- `/sign-in` title is now "Sign in | Reroute". The redirect behavior is unchanged.
- Shared hrefs in `src/lib/siteLinks.ts`.
- Smoke edit: the navigator spec's "Sign in" locator is scoped to `main`, because the header adds a second "Sign in" link. The `href="/sign-in"` assertion is unchanged.

**Verified (automated):**
- vitest: 234 passing (19 files) · tsc: clean · lint: clean · build: OK, `/` still static (○)
- Browser check on the local production build at 375 px and 1200 px: all five header items present, `/compare` has the routes link
- Smoke on the local production build (3000): both specs passed (navigator 0.4 s, demo path 7.5 s)
- Fresh-reviewer subagent: no high flags. Fixed two mediums (placeholder width, tap-target height). Remaining flags are listed below.
- Smoke on preview (SMOKE_REQUIRE_ARI=1): passed, both specs; demo path with Ari (9.7 s)

**Verified (Lance):**

**Review flags (open):**
- Medium: if Clerk never loads, the header shows no sign-in link at all. `/sign-in` is then reachable only through the landing footer.
- Low: the header shows "Sign in" on the sign-in page itself, and `/sign-in` is hard-coded in `AuthLink`.
- Low: the header is light above the dark landing page. No `aria-current` on the active link.

**Known limitations:**
- Sign-in from the header lands on `/navigator` after sign-in (the existing fallback redirect).

## N1b: Sign in to Ask Ari + daily limit (Wed Dec 2, 2026, W12)

**Goal:** Access model B. Signed-out people get a free template "Quick summary" (no model call). Signed-in people get Ari's live answer, up to 10 per Pacific day.

**Decisions:**
- New table `AriAsk` (id, userId = Clerk id, source `ari | backup | quick`, createdAt), index on (userId, createdAt). It never stores the note or the answer. Migration `20261202175047_add_ari_ask` is additive only (1 enum, 1 table, 1 index). Lance reviewed the SQL before it was applied.
- `canAskAri({ signedIn, asksToday, limit })` is the permission check. Signed out → quick. Signed in → live until the limit. Bad counts or limits fail closed (over_limit).
- `startOfPacificDay(now)` gives the UTC instant of Pacific midnight, correct on both DST days.
- The limit counts `ari` + `backup` rows (every model attempt, including timeouts and failed checks) since Pacific midnight. Lance chose this.
- The server action decides on the server: `auth()` → no userId = quick summary, with no DB write and no model call. When signed in, it reserves a row first and then counts the others, so parallel asks can't both slip under 10. If the limit check fails, it shows the backup with no model call and relabels the row `quick`. If Clerk fails, the ask is treated as signed out and logged as `[ari] auth_failed`.
- Panel headings: "Ari's take" / "Backup answer (Ari is unavailable right now)" / "Quick summary". Quick adds "Sign in for Ari's full take" → `/sign-in?redirect_url=<this /compare URL>`. Over the limit: "You've used today's 10 Ari answers. Back tomorrow." (the 10 comes from the server).
- `fallbackAnswer(comparison, "quick")` keeps the same facts but drops "Ari is unavailable" from the summary.
- Proxy matcher adds `/compare`, because `auth()` throws unless `clerkMiddleware()` ran and the server action POSTs to `/compare`. That page was already request-time. `/` stays static, and `/programs` gets no Clerk headers. No cacheComponents conflict.
- Smoke: `smoke.spec.ts` (signed out) now expects "Quick summary" and the sign-in link. New `ari-signed-in.spec.ts` uses `@clerk/testing` ticket sign-in (`E2E_CLERK_USER_EMAIL`). With `SMOKE_REQUIRE_ARI=1` it must show "Ari's take" and fails if the creds are missing or the user is over the limit.
- `/ship-pr` gains step 1b: a fresh reviewer subagent.
- **Banning a user:** Clerk Dashboard → Users → pick the user → "Ban user". This ends their sessions, so `auth()` sees no user and they get the Quick summary.

**Verified (automated):**
- canAskAri: 13 tests, red (stub) then green. startOfPacificDay: 10 tests, red then green (the invalid-Date test passed against the stub only because the stub threw).
- vitest: 241 passing, 19 files · tsc: clean · lint: clean · build: OK, `/` static (○), `/compare` partial prerender (◐)
- curl on the local production build: `/` and `/programs` have no Clerk headers; `/compare` and `/navigator` have Clerk headers
- Smoke, local production build: signed-out demo path (Quick summary + sign-in link + Clear) and navigator prompt passed. The signed-in spec was skipped (no smoke user yet). With `SMOKE_REQUIRE_ARI=1` and no creds, it fails with "E2E_CLERK_USER_EMAIL is not set".
- Signed-out asks wrote 0 AriAsk rows.
- Reviewer subagent: 0 high, 2 medium, 7 low. Fixed: ship-pr env list, un-charge the row on a failed limit check, log Clerk auth failures.
- Smoke on preview (SMOKE_REQUIRE_ARI=1): passed, 3/3. Navigator prompt (2.1 s); signed-out demo path with Quick summary (6.0 s); signed-in Ask Ari with Ari's take via Clerk testing token (13.0 s). Clerk testing tokens work on the Vercel preview
- Merged origin/main (#11, #12, #14) into the branch; prompt-log conflict resolved by keeping every entry. Rerun: vitest 288 passing, 23 files · tsc · lint · build clean (`/` and `/routes` static) · local smoke 3/3
- Over-limit check on preview (merge commit `5a81057`), smoke user only: INSERT 10 marked rows (`overlimit-check-01`…`10`) → signed-in ask showed "Quick summary" + "You've used today's 10 Ari answers. Back tomorrow.", no sign-in link, no model call (screenshot: `/tmp/n1b/overlimit-preview.png`, local only) → DELETE 10 (filtered on the smoke user's id and the marker prefix). Recount: 2 `ari` + 1 `quick`
- Final smoke on preview after the merge (SMOKE_REQUIRE_ARI=1): passed, 3/3. Navigator prompt (1.7 s); signed-out Quick summary (4.4 s); signed-in Ari's take (10.1 s)
- Smoke on production (SMOKE_REQUIRE_ARI=1): passed, 3/3. Navigator prompt (1.9 s); signed-out Quick summary (5.1 s); signed-in Ari's take (12.7 s). Merge commit `6417088`

**Verified (Lance):**

**Known limitations:**
- The smoke user shares the 10/day limit; busy days across 3 lanes can trip SMOKE_REQUIRE_ARI.
- Clerk testing tokens work on the Vercel preview; production is unverified until the post-merge smoke.
- Parallel asks near the limit can both be refused (fails closed). Over-limit asks still add a `quick` row each. A missing API key still uses up asks (logged as backup).
- `/sign-in` is still titled "Navigator sign-in", and its fallback redirect is `/navigator`.
- AriAsk rows are never pruned.
- npm audit: new moderate `minimatch` (via shadcn → ts-morph), plus the existing `cross-spawn` critical. Not fixed here.

**Commits:** see `git log main..n1b-ari-signin`.

## N3: Navigator confirm and retire programs (Wed Dec 2, 2026, W12)

**Goal:** Navigators can confirm and soft-retire programs. Retired programs disappear from /programs, /compare and Ari but stay on /navigator with an Un-retire button.

**Decisions:**
- No schema change. The existing `status` (active|retired) and `lastConfirmedAt` fields are used. No migration, no DELETE SQL, nothing deleted.
- Tests first, red→green, one commit each: `PUBLIC_PROGRAM_WHERE` visibility guard (4 tests) and `retireProgram`/`unretireProgram`/`confirmProgram` (16 tests).
- `/programs`, `/programs/[id]` and `loadComparison` (shared by /compare and Ari) all filter with the one `PUBLIC_PROGRAM_WHERE` constant. A test fails if a query goes back to an inline filter.
- The lifecycle core checks the navigator role first, then that the program exists, then does one write. An auth error refuses. Its database interface has no delete operation.
- Server actions re-read the role from Clerk on every call. A database error shows the "Couldn't update" banner, not a 500.
- Program page now says "Confirmed <date>" (was "Last confirmed"); `docs/specs/f6-detail.md` updated to match.
- Retire has no confirmation dialog because Un-retire reverses it.
- `/routes` reads static seed data, not the database, so retiring does not affect it.
- Local `npm ci` was needed after pulling main (new `ariAsk` table and `@clerk/testing`). It runs `prisma generate` only and does not touch the database.
- Fresh reviewer subagent: no high flags. Medium flags fixed: database error banner, behavioral visibility test, stale spec wording. Not fixed: Confirm does not check status (harmless).

**Verified (automated):**
- vitest: 314 tests across 25 files, all pass
- `npx tsc --noEmit`: clean
- `npm run lint`: clean
- `npm run build`: passes
- Smoke on localhost:3001: 2 passed, 1 skipped (the signed-in Ari spec)
- Smoke on preview (SMOKE_REQUIRE_ARI=1): passed, 3/3. Navigator prompt (2.1 s); signed-out demo path (5.7 s); signed-in Ask Ari with Ari's take via Clerk ticket sign-in (12.6 s). The first two runs failed only because `E2E_CLERK_USER_EMAIL` was missing from this worktree's `.env`.
- Smoke on production (SMOKE_REQUIRE_ARI=1): passed 3/3 (navigator 1.3 s, demo path 4.0 s, Ari's take 10.4 s), merge 1e4d35c.

**Verified (Lance):**
- Confirm on "TEST – Sample" → "Program confirmed." and its page shows "Confirmed Dec 2, 2026".
- Retire → "(retired)" with Un-retire on /navigator; gone from /programs; its detail page shows not found.
- Un-retire → back on /programs. Correction (Dec 3): TEST – Sample was still active after the N3 check. It was retired on Dec 3 by Claude in Chrome (Lance approved) and is confirmed hidden from the live /programs page.

**Known limitations:**
- Previews use the same database as production, so retiring or confirming on the preview changes the live site.
- The signed-in Retire/Un-retire/Confirm buttons are not in smoke. They need a navigator login, so Lance checks them by hand on the preview.
- Confirm does not check status, so a stale page could stamp a just-retired program. This is harmless.
- Retire is a single click with no dialog.
- /routes still shows its static sample programs whatever their status.

**Commits:** `b5b2943`, `d71c741`, `749d4f9`, `a8998f7`, plus this one. The branch also carries `76f871f` (N2 production smoke result).

## N4 + N5: Outcome reports with navigator approval (Wed Dec 2, 2026, W12)

**Goal:** Anyone can share what happened after a program (no sign-in). Reports save as pending; navigators approve or reject them on /navigator. Only approved reports ever count in outcome numbers.

**Decisions:**
- Migration `20261202193106_add_report_review_fields`, additive only: `OutcomeReport` gains nullable `submitterHash`, `reviewedBy`, `rejectionReason`, plus index (programId, submitterHash, createdAt). Lance reviewed the SQL before it was applied.
- Fingerprint (Lance chose): a random UUID in an httpOnly, Secure, SameSite=Lax cookie `rr_reporter` (1 year). Only its SHA-256 hash is stored. No IP is stored and no new secret is needed. Shared reentry-center computers aren't blocked for separate browser sessions.
- Exit date (Lance chose): month + year, stored as the last instant of that Pacific month, so a report can never mature early. The current month is allowed and counts as "still in their 90-day window."
- Approval keeps `verification = self_reported` (Lance chose). Approval means "OK to count," not "verified."
- `hashSubmitter`, `validateReportInput`, `submitReport` (fails closed on a bad hash; status/verification/isSample are fixed on the server; same program + same hash within 24 h = duplicate, a future timestamp also blocks), `reviewReport` (role check first; Clerk errors = forbidden; reason trimmed, max 500 chars, dropped on approve; conditional update only while still pending, so a decision can't be flipped).
- Two guards for "only approved counts": `programOutcomes` already filtered on approved. Now the `/programs`, `/programs/[id]` and `loadComparison` queries also load only approved reports, so pending rows never leave the DB for public pages or Ari.
- Program page: "Share what happened" opens a panel (no new shadcn dependency). After submit it states exactly what is stored and that a navigator reviews it first.
- /navigator: "Pending reports" (oldest first, up to 100) above Programs. Approve, or Reject with an optional reason. A banner confirms the decision.
- Smoke: new read-only check that the form opens. It never submits, so production gets no junk rows.

**Verified (automated):**
- Tests first, red → green: hashSubmitter 10 (red: the 5 "throws" cases passed only because the stub threw), validateReportInput 37, submitReport 15, reviewReport 24.
- onlyApprovedCounts: 6 regression tests across card, detail and compare. They passed on the first run (the filter already existed); with the filter temporarily changed to let pending count, all 6 failed; reverted, never committed.
- vitest: 380 passing, 28 files · tsc: clean · lint: clean · build: OK
- Local browser check (dev): an empty submit shows field errors; a valid submit (fictional: Cashout Crew, Mar 2026, Yes) shows the stored-data text; the cookie is httpOnly/Secure/Lax; after reload the count is still "2 of 11"; a second submit is blocked as a duplicate.
- /navigator: signed out → sign-in prompt only. Smoke user (not a navigator) → "You don't have navigator access.", no queue, no Approve buttons.
- Smoke, local production build: 4/4 (navigator prompt, signed-out demo path, Share what happened opens, signed-in Ari's take).
- Reviewer subagent: 0 high, 2 medium, 4 low. Fixed: the form now keeps its answers after duplicate or error messages.
- Smoke on preview (SMOKE_REQUIRE_ARI=1): passed, 4/4. Navigator prompt (3.0 s); signed-out Quick summary (6.1 s); Share what happened opens (0.7 s); signed-in Ari's take (12.0 s)
- Merged origin/main (N3, #15) into the branch. Both guards kept: public queries use `PUBLIC_PROGRAM_WHERE` and load only approved reports, and `programIsActive` uses `PUBLIC_PROGRAM_WHERE`. Both navigator feature sets kept. Prompt-log: every entry kept. Rerun: vitest 406 passing, 30 files · tsc · lint · build clean · local smoke 4/4 (Ari's take 9.5 s)
- Smoke on preview after the merge (SMOKE_REQUIRE_ARI=1): passed, 4/4. Navigator prompt (3.2 s); signed-out Quick summary (5.4 s); Share what happened opens (0.8 s); signed-in Ari's take (13.1 s)
- Bug found by Lance before ship: after the "already shared in the last 24 hours" error, the form cleared Month/Year and the answer (React 19 form reset, same as N2: the remount was there but the fields were uncontrolled). New smoke test "share form keeps answers after an error" uses validation errors (no DB write, the same result → remount path): red (Month "" instead of "03"), then green after making Month/Year/answer controlled.
- After the fix: vitest 406 passing, 30 files · tsc · lint · build clean · local smoke 5/5. Smoke on preview (SMOKE_REQUIRE_ARI=1): passed, 5/5. Navigator prompt (3.2 s); signed-out Quick summary (6.2 s); Share what happened opens (1.0 s); answers kept after an error (2.3 s); signed-in Ari's take (12.2 s)
- Smoke on production (SMOKE_REQUIRE_ARI=1): passed 5/5 (navigator 1.6 s, demo path 5.1 s, Share what happened 0.8 s, answers kept after an error 1.9 s, Ari's take 10.3 s), merge a3456c2.

**Verified (Lance):**
- Verified (Claude in Chrome, Lance approved each step; GIF n4n5_navigator_check.gif): duplicate blocked within 24 hours ✅; navigator rejected 2 test reports with reason "test", banner shown ✅; Big Rig still 6 of 7 after rejecting ✅; seed Chair Ready pending reports left alone ✅.
- Dec 3, Claude in Chrome, Lance watched live: on the preview after the fix, a second Big Rig report (Feb 2026, No) was blocked with the 24-hour message, and Month, Year and the answer stayed filled in. Big Rig still 6 of 7. GIF n4n5_duplicate_keeps_answers.gif.

**Known limitations:**
- Local and production use the same Neon database, so the migration was live in production before this PR merged (additive only; `main` kept working).
- Clearing cookies, a private window, or a script without the cookie gets around the 24 h duplicate check. There is no other limit on public submissions. The queue shows the oldest 100, with no bulk reject. A per-program submission cap is a later task (Lance's call).
- Two simultaneous submits from one browser can both pass the duplicate check (no lock).
- Safari on plain-http localhost drops the Secure cookie, so the duplicate check can't be tested there (production is https).
- Rejected reports are kept, never pruned.
- Approve/reject as a real navigator was not browser-tested by automation (no navigator test account).

**Commits:** see `git log main..n4-n5-reports`.

## P2: More sample programs (Thu Dec 3, 2026, W12)

**Goal:** Add 5 fictional LA-area programs (10 → 15), mixing pay types, conditions and outcome stories, without touching existing rows. Production shares the database.

**Decisions:**
- 5 new programs (all `isSample: true`, labeled Sample data):
  - Greenway Landscape Crew: hourly $19.50–$21.50, confirmed conditions, weak 2 of 9.
  - Transit Ready Pathway: $600/week + transit pass, reported conditions, strong 7 of 8.
  - Sparks Electrical Pre-Apprenticeship: $2,400 in 4 milestones, hidden (1 matured answer, 4 too early).
  - Print & Sign Shop Training: non-cash, hidden (2 known + 1 unknown).
  - Coastline Hospitality Bridge: $1,800/month, confirmed conditions, 4 of 7 with 2 too early and 1 pending.
- `P2_PROGRAMS` / `P2_REPORTS` in `seedData.ts`, appended to `SEED_PROGRAMS` / `SEED_REPORTS`. Every P2 report points at a P2 program, so the insert can't change an original program's numbers.
- The new programs get Confirmed Dec 3, 2026 (the day they were added), not the original Nov 1.
- Coastline's condition note was reworded from "90% attendance" because the detail-page test bans "%" anywhere in the page data. The test was right; the data changed.
- **Test change (Lance's OK):** `toProgramDetail` test 12 ("every seed program shows last confirmed Nov 1, 2026") was narrowed: the original 10 must show Nov 1, 2026 and the 5 P2 programs Dec 3, 2026. All 15 dates are still pinned. Reason: the P2 programs were added Dec 3, and showing Nov 1 would be false.
- Seed tests 1 and 3 updated from 10 to 15 programs (a spec change, not a weaker test).
- `prisma/seed-p2.ts`: dry run by default; `--apply` inserts only missing P2 rows with `createMany({ skipDuplicates: true })` (INSERT … ON CONFLICT DO NOTHING) in one transaction. No update or delete path. The full seed (`npx prisma db seed`) was not run.
- Commit 2 added `docs/session-log.md` (Lane A only) with Lance's Dec 3 morning entry.

**Verified (automated):**
- Tests first: P2 stubs + tests ran red (20 failing; tests 7 and 8 passed only because the P2 list was empty), then green after the data.
- vitest: 425 passing, 30 files · tsc: clean · lint: clean · build: OK
- DB (Lance OK'd each step):
  - Dry run: 5 programs / 36 reports to insert, 0 present.
  - `--apply`: "Inserted 5 programs and 36 reports."
  - Dry run again: "0 to insert, 5 already present" and "0 to insert, 36 already present".
  - Correction: the pre-run summary said 37 reports; the real count is 36 (Greenway 9, Transit 9, Sparks 5, Print 3, Coastline 10). The data never changed.
- Production, read-only:
  - `/programs`: 15 cards, the original 10 unchanged (Big Rig 6 of 7, Confirmed Nov 1).
  - New outcomes: Greenway 2 of 9, Transit 7 of 8, Coastline 4 of 7 with "2 still in their 90-day window"; Sparks and Print "Not enough reports yet".
  - New programs show Confirmed Dec 3, 2026.
  - `/compare` with Transit, Greenway and Sparks: pay row first, then 7 of 8 / 2 of 9 / Not enough reports yet; no score.
- Smoke, local production build: 5/5.
- Reviewer subagent: 0 high, 1 medium, 7 low.
  - Fixed: the test 12 reason is logged here (medium); test 13 renamed to match what it checks.
  - The rest are under Known limitations.
- Smoke on preview (SMOKE_REQUIRE_ARI=1): passed, 5/5. Navigator prompt (2.8 s); signed-out demo path (6.7 s); Share what happened opens (0.8 s); answers kept after an error (1.9 s); signed-in Ari's take (12.5 s)
- After syncing seedData.ts to the navigator copy edits and pointing /ship-pr's production smoke at https://reroutenav.com: smoke on preview (SMOKE_REQUIRE_ARI=1) passed, 5/5, with Lane A's own smoke user (+smoke-a, Clerk Development). Navigator prompt (2.4 s); signed-out demo path (5.4 s); Share what happened opens (0.6 s); answers kept after an error (1.9 s); signed-in Ari's take (12.2 s). An earlier rerun failed only because the smoke user was over the shared daily limit, and the next one because +smoke-a didn't exist in Clerk yet.
- Smoke on production (SMOKE_REQUIRE_ARI=1, https://reroutenav.com): passed 5/5 (navigator 1.6 s, demo path 4.8 s, Share 0.9 s, answers kept 1.9 s, Ari's take 11.1 s), merge f9caa40.

**Verified (Lance):**
- Dec 3, Claude in Chrome, Lance watched live: fixed the two copy issues from review through /navigator Edit (no SQL). Sparks description → 'Wiring basics and safety certs. A new cohort finished this fall.' Coastline condition note → 'Stipend is reduced for months with more than two missed days.' Both showed 'Program saved.', and the live detail pages show the new text with unchanged outcomes. GIF p2_navigator_copy_edits.gif.

**Known limitations:**
- Too-early reports mature between about Jan 13 and Feb 13, 2027. Sparks will then show 3 of 4 and Coastline 6 of 9. The original 10 drift the same way.
- Coastline's pending report is in the live navigator queue on purpose. Approving it makes Coastline 5 of 7.
- P2 reports carry `reviewedAt` Nov 20, before their programs' Dec 3 confirm date. Not shown anywhere today.
- `npx prisma db seed` would now upsert all 15 programs and reset their confirm dates. Still never run it against production.

**Commits:** see `git log main..p2-more-programs`.

## P1 — Clickable program cards + "What Reroute is" section

**Prompt:** Make the whole ProgramCard a link (hover/focus lift, keyboard accessible, Compare checkbox still independent). Add a short "What Reroute is / isn't" section under the landing hero. Don't touch `src/app/programs/*`, actions, prisma, or Ari. Keep `/` static.

**What was built:**
- Stretched-link pattern: the title link's `::after` covers the card; the Compare label is `relative z-10`, so it sits above the link and there are no nested interactives.
- Lift on hover, and on link focus-visible only (not checkbox focus). Movement is `motion-safe` only.
- Disabled Compare label (3 picked) is `pointer-events-none`, so clicks fall through to the card link and open the page (reviewer medium, fixed per Lance).
- New `e2e/program-card.spec.ts` (reviewer medium, fixed): card body opens the program page; the checkbox toggles without navigating; a disabled label opens the program.
- Landing: two-column "Reroute is / isn't" section (stacked on mobile). POINTS unchanged per Lance.
- Merged origin/main (PR #18); all prompt-log entries kept.

**Review notes (fresh reviewer, no high flags):**
- Low, not fixed: the link uses `outline-none` and relies on the card ring (`:has()`), so forced-colors mode may show no focus ring.
- Low, not fixed: "Pay shown first…" in "Reroute is" overlaps the existing POINTS line.

**Verified (automated):**
- vitest: 425 tests across 30 files, all pass
- `npx tsc --noEmit`: clean
- `npm run lint`: clean
- `npm run build`: passes, `/` still static (○)
- Smoke local (`npm start`, localhost:3000): 8 passed
- Smoke on preview (SMOKE_REQUIRE_ARI=1): passed, 8/8 including Ari's take (11.4 s)

**Verified (Lance):**
- Dec 3, Claude in Chrome, Lance watched live: on the preview, hover shows the card shadow and title underline; ticking Compare on CashOut Crew kept the page on /programs with "1 picked"; clicking the Big Rig card body opened its page; the "What Reroute is, and isn't" section shows on the landing page. GIF p1_cards_about_check.gif.

## B1: Reroute MCP server, read-only spike (Thu Dec 3, 2026, W12)

**Built:**
- `/mcp`: stdio MCP server on `@modelcontextprotocol/sdk` 1.32.2 (zod ^4.6.7 declared directly). Three tools, all marked read-only: `list_programs`, `get_program`, `compare_programs`.
- Numbers come from the site's own functions: `toProgramCard`, `toProgramDetail`, and `parseCompareIds` → `matchSelection` → `comparePrograms` (the same path as `loadComparison`). No number is computed in `/mcp`.
- Queries use `PUBLIC_PROGRAM_WHERE` and `ORDER BY name`, like the site. A second `isPublic` filter drops retired rows. Only approved reports count (`programOutcomes`).
- Every response carries "Sample data, not real opportunities." Database errors return a fixed "unavailable" message, never the error text.
- `mcp/README.md`: Claude Desktop config with absolute `tsx` + `--tsconfig`. `DATABASE_URL` goes only in your own Desktop config, never committed.
- `vitest.config.mts` now also runs `mcp/**/*.test.ts`.

**Test change (Lance approved):** "matches the site's card data, A→Z" expected JavaScript's sort. Lance asked to keep the database's ORDER BY name instead, so the test now expects input order, and a new test fails on any re-sort (checked by re-adding the sort: 2 failures).

**Verified (automated):**
- MCP tests: 18 (12 tool-output, 6 protocol over an in-memory transport). Retired-filter mutation check: 3 failures, then restored.
- vitest: 332 passing (27 files) · tsc: clean · lint: clean · build: OK, `/` static
- Smoke on the local production build (3002): 3 passed (navigator 0.4 s, demo path 3.2 s, signed-in Ari 8.3 s)
- Read-only live DB check, started from `/` like Claude Desktop: 11 programs, X of Y matches the seed tests, compare pay row first; without `DATABASE_URL` it prints the Desktop-config hint
- Reviewers: 2 fresh subagents (second one given the task text verbatim). High fixed (Desktop launch crash). Medium fixed (missing-URL message). Lows below.
- Smoke on preview (SMOKE_REQUIRE_ARI=1): passed 3/3; signed-in Ari's take (12.0 s)
- After merging P1 + P2: vitest 443 passing (32 files) · tsc · lint · build OK · local smoke (3002) 8/8
- Smoke on preview after merge (SMOKE_REQUIRE_ARI=1): passed 8/8; signed-in Ari's take (11.1 s)
- Smoke on production (SMOKE_REQUIRE_ARI=1): passed 8/8, merge d655017.

**Verified (Lance):**
- Dec 3, Lance watched live: Reroute MCP connected in Claude Desktop (local stdio); list_programs, get_program and compare_programs returned live data matching the site.

**Review flags (open, low):**
- The Prisma queries in `mcp/data.ts` have no automated test (covered by the manual live check and the `isPublic` second filter).
- Read-only is enforced by the code, not the database role. The README recommends a read-only role.
- `get_program` trims the id; `/programs/[id]` doesn't.

**Known limitations:**
- "TEST – Sample" is now retired, so MCP hides it just as the site does. The live DB has 15 programs.
- Not tried in the Claude Desktop app itself. The launch was checked with the SDK's stdio client from `/`.

## N6: Full CRUD tested end to end (Thu Dec 3, 2026, W12)

**Goal:** Prove one program's whole life works as a navigator would run it: create → edit → shows on /programs → confirm → a public report lands as pending → navigator rejects it → retire → hidden from /programs, /compare and MCP.

**Decisions:**
- One opt-in Playwright spec, `e2e/navigator-crud.spec.ts`. It runs only with `E2E_NAVIGATOR=1` (`npm run e2e:navigator`) and is skipped in the default smoke. With the flag on but `E2E_CLERK_NAVIGATOR_EMAIL` missing, it fails rather than skips.
- Navigator test user: `E2E_CLERK_NAVIGATOR_EMAIL`, a Clerk Development user with Public metadata `{"role": "navigator"}` (Lance created it). `global.setup.ts` now runs Clerk setup when either smoke user is set.
- Shared database rules: nothing is deleted. Each run creates one `E2E – <UTC timestamp>` program (renamed "… (edited)") and one report, and ends with the program retired and the report rejected (reason "E2E test").
- MCP is checked with the real stdio server (`tsx mcp/index.ts`) through the SDK client, as Claude Desktop runs it. It reads the shared database. The spec checks the program is there before retiring and gone after, so the "hidden" check can't pass vacuously.
- Next 16 with Cache Components keeps up to 3 earlier routes in the DOM, hidden with `<Activity>`. The spec therefore loads each step's page fresh and only fills visible form fields.
- Cleanup always runs once a create was clicked. It works only through the navigator UI. It re-finds the program and its pending reports by the unique timestamp, rejects any pending report, retires the program if it's still active, and logs `CLEANUP FAILED` with the id for anything it can't confirm. Flags are set before each write, and every check waits up to 20 s.
- Lance's decisions: leftover retired E2E rows are accepted; a ~30–60 s public window per run is acceptable; the spec runs manually, not in `/ship-pr`; the oldest-100 queue limit is logged, not fixed.

**Verified (automated):**
- Red check: with `E2E_NAVIGATOR=1` and no navigator user, it failed with "E2E_CLERK_NAVIGATOR_EMAIL is not set". Without the flag: 1 skipped.
- Local production build, 3 runs:
  - Run 1: step 1 passed, created `cmx8hlohd0000ue9k03k3gare` ("E2E – 2026-12-04T04:31:57Z"). Step 2 failed: the edit field matched a hidden copy of the Add form kept by Next. The test hit its 4-minute timeout, so cleanup couldn't run. **The program stayed active, and so was public on production, for about 5 minutes (about 04:32–04:37 UTC, Dec 4).** Claude retired it through /navigator with a one-off script, and checked that reroutenav.com /programs showed no "E2E –" rows. No report was created in this run.
  - Run 2: steps 1–5 passed. Step 6 failed: its pending-row locator broke after "Reject…" swapped in the reason form. Cleanup rejected the report and retired `cmx8hsa7q0001ue9k2xd2wfut`.
  - Run 3: **all steps passed (23.6 s).** It created, rejected the report for, and retired `cmx8hthhv0003ue9k63l2g38p` ("E2E – 2026-12-04T04:38:02Z (edited)").
- After the runs: **3 retired E2E programs** (ids above) and 0 pending E2E reports on /navigator.
- vitest: 443 passing, 32 files · tsc: clean · lint: clean · build: OK · local smoke: 8 passed, 1 skipped (N6)
- Reviewer subagent: 2 high, 2 medium, 3 low.
  - Fixed, both highs and both mediums: cleanup could miss rows whose writes succeeded but whose checks failed; checks used the 5 s default; a pending report could be skipped silently; cleanup searched by a possibly stale name.
  - Lows are under Known limitations.
- Smoke on preview (SMOKE_REQUIRE_ARI=1): passed, 8 passed, 1 skipped (N6). Navigator prompt (2.2 s); program-card specs (3.4 s, 0.6 s, 0.8 s); demo path (4.7 s); Share what happened opens (0.8 s); answers kept after an error (2.1 s); signed-in Ari's take (12.4 s)
- Navigator spec on preview: **all steps passed (33.7 s)** after the review fixes. It created, rejected the report for, and retired `cmx8i9pmw000102m84j4yhi43` ("E2E – 2026-12-04T04:50:36Z (edited)"). No CLEANUP FAILED. That makes **4 retired E2E programs** in total.

- Smoke on production (SMOKE_REQUIRE_ARI=1, https://reroutenav.com): passed, 8 passed, 1 skipped (N6 navigator spec, not run on production). Navigator prompt 2.3 s, program-card 3.3 / 0.7 / 1.0 s, demo path 5.2 s, Share 0.8 s, answers kept 1.9 s, Ari's take 10.8 s. Merge 3410e8d.

**Verified (Lance):**
- Lance watched the live preview check in Chrome: no E2E programs on /programs, /navigator signed-out prompt works, PR checks green.

**Known limitations:**
- Each run leaves one retired `E2E – …` program and one rejected report forever. They show in /navigator's Programs list as "(retired)".
- Each run makes the test program public on production for about 30–60 s, because the database is shared.
- The step 5 "doesn't count" check can't fail with only one report: outcomes are hidden below 3 known answers anyway. Unit tests cover the "only approved counts" rule.
- `playwright.config.ts` loads `.env`. If `E2E_NAVIGATOR=1` were ever put in `.env`, every smoke run, including production, would run the CRUD flow. Keep it in the shell only.
- The /navigator queue lists only the oldest 100 pending reports. If more than 100 are pending, step 6 can't find the test report, and cleanup logs CLEANUP FAILED.
- Smoke output now reads "N passed, 1 skipped".

**Commits:** see `git log main..n6-crud-e2e`.

## Dec 4 notes (Fri Dec 4, 2026, W12)

- **Incident: E2E program un-retired.** `cmx8hlohd0000ue9k03k3gare` ("E2E – 2026-12-04T04:31:57Z", from N6 run 1) was retired around 04:37 UTC on Dec 4 but was active again by about 17:50 UTC. Lance re-retired it via /navigator at about 17:57 UTC. Root cause still open. A read-only check found only one code path that sets an existing program back to active (the /navigator Un-retire action); seeds, specs, scripts, MCP and the other lanes were ruled out. The re-retire overwrote `updatedAt`, so the time of the un-retire is lost. Likely cause: Un-retire clicked by a signed-in navigator (Retire and Un-retire share one button spot, so a double-click undoes a retire). Fix planned in admin polish.
- Dec 4 1:1 with Shawn (instructor): sample data is fine for Demo Day, add more of it. Core promise: users build their own month-by-month earnings graph for 2–3 paths (today / 1 year / long term) with effort shown. Ari explains the long view. MCP is done — mention only. Rename Navigator to Admin (RBAC). Keep landing page, replace its image. Add an About page.

## Projection core: Path Builder numbers (Fri Dec 4, 2026, W12)

**Goal:** Users pick 2–3 paths; code computes each path's month-by-month earnings (Year 1 by month, then Years 2, 3, 5), where people tend to stop, and the effort. Code owns every number; Ari explains later. In scope since the Dec 4 Shawn 1:1 (`docs/scope.md` updated; "no percentages" kept).

**Decisions:**
- **Migration `20261204225806_add_projection_inputs`** (additive; Lance reviewed the SQL and said "apply"):
  - 4 enums: `ProgramVerification`, `PathType`, `ProgramFormat`, `RequirementTag` (12 tags).
  - Program, 16 nullable or defaulted columns: `pathType`, `format`, `durationDays`, `totalHours`, `hoursPerWeek`, `firstPayAfterDays`, `credentialEarned`, `wageAfterLowCents`/`wageAfterHighCents` (hourly, in cents), `hoursAfterPerWeek`, `yearlyGrowthBps` (internal, never shown), `requirementTags`, `whatYouDo`, `rules`, `verificationStatus` (default UNVERIFIED), `verifiedAt`.
  - OutcomeReport: `leftEarlyMonth`, `jobEndedMonth`.
  - Existing pay fields (`payType`, `payAmountCents`, `payMaxAmountCents`, `payPeriod`) are reused. No DAILY option.
- **Migration `20261204233641_default_empty_lists`** (Lance said "apply"): `@default([])` for `requirementTags` and `whatYouDo`, plus a NULL-only backfill UPDATE on those two columns. A read-only check afterwards found 0 of 20 programs with NULL lists.
- **Contract `src/lib/projection/types.ts`** (for Lane B):
  - `PathProjection`, `PathSummary`, `PROJECTION_LABEL`, `PROJECTION_MONTHS`, `HIDDEN_REASON`.
  - Approved changes A–D: month values are `number | null` cents; stops carry `count`/`outOf` (UI shows X of Y) plus `share` for sorting; `effort.level` can be null; retired paths are hidden and skipped by `summarizePaths`.
- **`projectPath(program, reports, now)`** is a pure function. `now` is needed for the 90-day maturity rule.
  - **Time:** one month = 365/12 days (365/84 weeks) everywhere. Program months = ceil(durationDays × 12/365).
  - **Program pay:** accrues per day and is rounded on the running total, so the months add up exactly. Total and milestone pay are spread evenly.
  - **Late pay:** late, not lost. Pay owed before `firstPayAfterDays` lands in month ceil(days ÷ 365/12), even after the program ends.
  - **Path types:** TRAINING pays $0 during the program. JOB earns its own pay fields from month 1 (no hire rate). A missing `pathType` counts as a paid program.
  - **After the program:** wage × `hoursAfterPerWeek` × weeks per month × hire rate. The hire rate is X of Y from `programOutcomes`: approved, matured, hidden below 3 known.
  - **Years 2, 3, 5:** × (1 + growth)^(years after Year 1). Missing growth → null.
  - **Stops:** approved reports at least 90 days past exit only; one report makes one stop.
    - LEFT_EARLY at `leftEarlyMonth`.
    - NO_JOB_YET at program end + 3.
    - JOB_ENDED at program end + `jobEndedMonth`, only if hired.
  - **Effort:** Light under 20 hrs/week, Medium 20–34, Heavy 35+. Under 7 days long, total hours are used instead.
  - **Unknown, never guessed:** missing or impossible inputs give `null`. Retired programs are hidden, with every number null.
- **`summarizePaths`:** most today (month 1), most over Year 1 (total of months 1–12), most at Year 5 (month 60). Ties keep every id; unknown values never win.

**Verified (automated):**
- Tests first: 58 red (one passed only because the stub throws) → 62 green. Lance's two changes (stop maturity; under-a-week effort) were tested first.
- Reviewer subagent: 1 high, 3 medium, 4 low.
  - High fixed: late pay that landed after the program vanished when the after-wage was hidden or unknown.
  - Mediums:
    - JOB fields: kept as built; schema comment fixed.
    - Empty lists: follow-up migration applied.
    - `hoursAfterPerWeek`: confirmed it was in the approved SQL.
  - Lows fixed (8 new tests, 6 red first): bad stop months, one report = one stop, impossible inputs.
  - Low kept: the after-wage starts the month after the program's last, partial month.
  - 70 projection tests.
- vitest: 513 passing, 34 files · tsc: clean · lint: clean · build: OK · local smoke: 8 passed, 1 skipped (N6)
- Smoke on preview (SMOKE_REQUIRE_ARI=1): passed, 8 passed, 1 skipped (N6). Navigator prompt (2.4 s); program-card (3.3 / 1.4 / 0.7 s); demo path (5.6 s); Share (1.0 s); answers kept (2.1 s); signed-in Ari's take (11.5 s)
- Smoke on production (SMOKE_REQUIRE_ARI=1, https://reroutenav.com): passed, 8 passed, 1 skipped (N6 navigator spec, not run on production). Navigator prompt 2.4 s, program-card 2.9 / 0.7 / 0.7 s, demo path 4.7 s, Share 0.8 s, answers kept 1.8 s, Ari's take 11.2 s. Merge 68f9104.

**Verified (Lance):**

**Known limitations:**
- No program has projection inputs yet, so every projection starts null or hidden. Next task: a fill-if-null script for the 15 sample programs (dry run first; writes only the new null columns).
- The after-program wage starts the month after the program's last, partial month, so that month shows stipend only.
- Late pay that would land after month 12 (first pay more than 335 days in) doesn't appear in Year 1.
- A 1-day program's derived hours/week is only used for pay maths; effort uses its total hours.
- No UI yet (Lane B builds against the contract). Ari doesn't read projections yet.

**Commits:** see `git log main..feat/projection-core`.

## C1: Admin fixes, rename + safe Retire / Un-retire (Fri Dec 4, 2026, W12)

**Goal:** Fix the Dec 4 incident (a double-click undid a retire) and rename what users see from "Navigator" to "Admin · Navigator".

**Built:**
- Rename (visible text only): page title "Admin · Navigator | Reroute", h1 "Admin · Navigator", add/edit page titles, landing footer link "Admin · Navigator sign-in", sign-in and no-access prompts, action messages. The `/navigator` URL, role names and `isNavigator` are unchanged.
- "Role-based access" note under the h1: only admins can add, edit, confirm, retire, and approve reports.
- Retired programs move to a separate "Retired programs (n)" section, a native `<details>` collapsed by default, below the active list. Un-retire exists only there. Rows keep "(retired)".
- `LifecycleButton`: inline two-step confirm, no browser dialogs. Retire → "Yes, retire" / "Cancel"; Un-retire → "Yes, make it public again" / "Cancel". "Yes" stays disabled for 400 ms (`CONFIRM_DELAY_MS`), so a double-click on the first button can never confirm.
- Confirm stays one click. Every lifecycle button is disabled while its action is pending (`useFormStatus`).
- Server guard (Lance approved): `retireProgramAction` / `unretireProgramAction` act only when the form sends exactly one `confirm=yes`. Otherwise they redirect to "Nothing changed" (`?saved=unconfirmed`). The role is still re-checked inside `programLifecycle`.
- New pure logic in `src/lib/lifecycleConfirm.ts`: `confirmReady`, `isConfirmed`, `splitByStatus` (unknown statuses fall into the retired list, never the active one).

**Test changes (all approved by Lance before editing):**
- `navigator.spec.ts:9`: "Sign in to use navigator tools." → "Sign in to use Admin · Navigator tools." Reason: label renamed.
- `navigator.spec.ts:13`: "You don't have navigator access." → "You don't have Admin · Navigator access." (count 0). Reason: label renamed. Updated so the negative check stays meaningful.
- `navigator-crud.spec.ts` step 8: Retire is two steps, now with a double-click check. Reason: two-step retire.
- `navigator-crud.spec.ts` cleanup: click `/^Retire /`, then `/^Yes, retire /`. Reason: two-step retire.
- `navigator-crud.spec.ts` new `openRetired` helper, called before checking retired rows in step 8. Reason: retired rows live in the collapsed "Retired programs" section, so the spec opens it first. No assertion removed.
- `navigator-crud.spec.ts` step 8: after a double-click on Retire, expect the "Yes, retire" step (not the Retire button) and no "(retired)". Reason: both clicks land on Retire before the re-render. The protected behavior (a double-click saves nothing) is unchanged, and the "(retired)" check makes it stricter.

**Verified (automated):**
- New unit tests: 11 (`confirmReady`, `isConfirmed`, `splitByStatus`), red against stubs, then green
- vitest: 454 passing (33 files) · tsc: clean · lint: clean · build: OK, `/` static
- Local smoke (3002): 8 passed, 1 skipped (N6)
- N6 locally (3002), run 1: failed at step 8 on the old double-click assertion. The page showed the confirm step and nothing was saved. Cleanup retired `cmx9mmder0000m89k5khh96lq` with no CLEANUP FAILED.
- N6 locally (3002), run 2: passed (25.8 s), including double-click Retire → nothing saved, double-click "Yes, retire" → retired, still retired after reload, Un-retire only in the Retired section
- N6 on preview: passed (41.1 s)
- Retired E2E programs: 3 more from these runs, 7 in total
- Reviewer subagent (task text verbatim): 1 high (N6 couldn't see rows inside the collapsed section), fixed with the approved `openRetired` change. 1 medium (cleanup and hidden retired rows): safe as written, no change. 3 low, below.
- Smoke on preview (SMOKE_REQUIRE_ARI=1): 8 passed, 1 skipped (N6); signed-in Ari's take (16.9 s)
- After merging PR #21 (projection core): vitest 524 passing (35 files) · tsc · lint · build OK · local smoke (3002) 8 passed, 1 skipped
- Smoke on preview after merge (SMOKE_REQUIRE_ARI=1): 8 passed, 1 skipped (N6); signed-in Ari's take (12.0 s)
- Smoke on production (SMOKE_REQUIRE_ARI=1, https://reroutenav.com): 8 passed, 1 skipped (N6); signed-in Ari's take (10.5 s), merge 5c7eea3.

**Verified (Lance):**

**Review flags (open, low):**
- The double-click protection depends on the 400 ms disabled "Yes", not on layout. After a retire, the next row moves up, and a late click there only opens that row's confirm step.
- Approve already disables while busy; no e2e covers its double-click.

**Known limitations:**
- Public copy ("A navigator reviews every report", "navigator-approved reports") still says navigator. It describes the reviewers, and the /compare body is off-limits.
- Each N6 run still makes its test program public for about 30–60 s, and leaves one retired E2E program.

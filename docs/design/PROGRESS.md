# Design facelift: progress

Tokens, type, components and rules live in [DESIGN-SYSTEM.md](DESIGN-SYSTEM.md). This file tracks the phases and the plans. Update it at every milestone.

## Schedule (locked Dec 6, 2026)
- New features stop **Thu Dec 10**.
- Facelift continues to a **hard stop Sun Dec 13**.
- Freeze for the **Mon Dec 14** dry run.

## Phase checklist (updated Dec 6, 2026)

- [x] **Phase 0: design audit** (Dec 6). Read-only. Audit, contrast check (52 pairs), Ari privacy check, the two docs, the Phase 1 plan and the U21 plan.
- [x] **Phase 1: foundation** (Dec 6, PR #35, live). Tokens, fonts, focus ring, motion constants, button and Card primitives, phone bottom nav (Explore, Compare, Routes, Ask Ari, More).
- [x] **Phase 2: page facelifts**, merged and live (the Programs, Landing and About items are "part 1": the facelift of those pages, not every later idea):
  - [x] Lane A: Landing (stays dark) + About: C4 About copy (#30), U23 part 1 (#40)
  - [x] Lane B: Compare + Path Builder + Build my stack: U24 (#39)
  - [x] Lane C: Programs: U25 part 1 (#37); Sample routes: U21 (#38); mobile bottom nav: Phase 1
- [x] **U21: Sample routes redesign** (#38, live). Pin rules below.
- [x] **L3: "what could go wrong on stage"** (#42, live): plain-words states with a next step, a 404 page, keyboard and Reduce Motion sweeps (now e2e specs).
- [x] **C5: Ask another AI on /compare** (#43, merged; its production smoke isn't in the log yet): copy-and-open buttons for Claude and ChatGPT, no model call from us.
- [ ] **U32: Compare demo-ready on a projector** (Dec 7, Lane B, PR open, not merged): chart labels 13.1 to 15.8 px on screen (12.2 px+ for small labels), chart min width 780 with no inside scroll at 110% and 125% zoom, one header row with "Jump to Ari", chips on one row, Path Builder title plus 209 px of chart on the 1280×800 first screen. Log: `docs/logs/u32-compare-demo.md`; screenshots in `references/u32/`.
- [ ] **U35: demo polish** (Dec 7, PR open, not merged): About placeholders gone; demo trio chart 327 px on the 1280×800 first screen and 126 px at 1024×640 collapsed; chart reveal within 600 ms; chip org names wrap; Routes bars fully on the first screen at both sizes. Log: `docs/logs/u35-demo-polish.md`; screenshots in `references/u35/`.
- [ ] **U37: cinematic landing + Home** (Dec 7, PR open, not merged): five full-screen scenes that fade and slide on scroll, gentle proximity snap, scroll-drawn amber-teal route line, violet and coral glows, reusable `.lift`/`.glow`, `StoryScene`, `RouteLine`, `HeroBackdrop` (swappable media). Home first in the sidebar and More; logo goes home. Note: scenes slide 40 px (Lance asked for slides), above the 6 px page-transition rule in section 7. Log: `docs/logs/u37-landing.md`.
- [ ] **Brand kit v1** (Dec 9, branch brand-kit, PR open, not merged): kit icons wired by app-router file conventions (favicon, icon 512, apple 180, manifest), R-mark lockup built in code with Poppins Bold for the wordmark only, on-dark in the midnight headers, amber glow and lift on hover/focus (glow only under Reduce Motion). Log: `docs/logs/brand-kit.md`.
- [ ] **U46: real stacking** (Dec 8, PR open, not merged; includes #63): Build my stack adds the first program's in-program pay while the two overlap (shared program-length rule; non-overlapping numbers unchanged), plain words for ends, overlap, $0 stretches and projections, new example (CashOut Crew + Peer Support), and "Stack these" on Compare. Log: `docs/logs/u46-stack.md`.
- [ ] **U43: app frame** (Dec 8, Lane A, PR open, not merged): the Sample data label moved from every app page into the app header (centered and bold; a slim strip on phones; never dismissible). The sidebar and More get a divider, then What's next and Meet the creator, each highlighted on its page. Ask Ari moved under Compare. Log: `docs/logs/u43-frame.md`.
- [ ] **U45: Flyer Drop and My Route previews** (Dec 8, Lane A, PR open, not merged): two static preview pages under What's next, with a bold "Preview: coming soon" banner, buttons visibly off, and no database, sign-in or AI. What's next links to both. Log: `docs/logs/u45-previews.md`; screenshots in `references/u45/`.
- [ ] **U47: turning points on Routes** (Dec 8, PR open, not merged): three cards per road (first open; label, month, short line; open shows the month's amount and note word for word), pins on the same months, Tomas's year-end line. Log: `docs/logs/u47-turning-points.md`.
- [ ] **U50: dark/light switch and midnight frame** (Dec 8, PR open into a-u45-previews, not merged): light by default, remembered, no flash; top bar and sidebar midnight in both modes; lift on clickable cards; subtle title glows; dark sign-in. Log: `docs/logs/u50-theme.md`.
- [ ] **U51: polish round 1** (Dec 8, PR open into main, not merged): landing road at night (pavement, amber edge glow, dashed center line, travelling light; Reduce Motion fully lit and still), flyer pins gone; Sample data label on the right beside the switch; sample contact card on program pages; Build my stack panels with a soft glow and steps 1 and 2; admin "How this works" guide. Log: `docs/logs/u51-polish.md`.
- [ ] **R2 part C: Ari page and Build my stack** (Dec 8, PR open into main, not merged): signed-in /ari order is the 3 quick questions (open), then the note, then one Ask Ari button; chips say where they came from and look like labels; the explainer is plain centered text; the Ari card is roomy and symmetric with a soft teal glow; Build my stack panels use the site's card style with a soft amber glow. Ari's prompt, checks, limits and numbers unchanged. Log: `docs/logs/r2-ari.md`.
- [ ] **U48: clear Ask Ari** (Dec 8, PR open, not merged; built on U44): signed out, two cards (sign in to ask, with a 3-pulse glow; or the 3 questions open for a quick summary) and no typing box; signed in, "What do you want to ask Ari?" first with Ask Ari under it and the questions folded; nothing shows until sign-in has loaded. Log: `docs/logs/u48-ari-clear.md`; screenshots in `references/u48/`.
- [ ] **U49: Compare dashboard** (Dec 8, PR open, not merged; includes U44 and U46): "Pay now", "Where it led" and "Projected Year 1" boxes above the chart (every program, chart markers, existing numbers), detail cards and effort rows folded under "See all the details", 207 px of chart at 1280×800, "Second program" label on Build my stack. Log: `docs/logs/u49-compare-dash.md`; screenshots in `references/u49/`.
- [ ] **R2 Compare (round 2, part B)** (Dec 8, PR open, not merged): roomier header and quiet Remove; a row of people under each "X of Y" in Where it led (one per counted report, filled in the chart color for a job; "Each person is one report with a known answer."); effort pills tinted with the path color; lighter gridlines; the hover note stays off the labels; the fold is "Program details: pay, length, who verified" with one tile per program. Log: `docs/logs/r2-compare.md`.
- [ ] **R3 polish: color roles** (Dec 9, Lane A, PR open into main, not merged): amber = main action, teal-green = the other option, violet = Ari. Chart path 3 pink → teal-green (shapes kept, checked under protanopia and deuteranopia); "Get my quick summary" teal-green outline; Ask another AI choices smaller and quieter, Open buttons solid teal-green with dark text. Log: `docs/logs/r3-polish.md`; screenshots in `references/r3/`.
- [ ] **Final pass** (Fri Dec 12 to Sat Dec 13): 390 px and 1280 px walk-through of every page, keyboard walk-through, contrast re-run, Reduce Motion check.
- [ ] **Hard stop Sun Dec 13.** Freeze Mon Dec 14.

Open follow-ups: Admin pages not restyled (post-demo); the new landing hero image (later); the Ari backup-answer fallbacks (`too_many_sentences`, U28 / PR #36, Lane A); the smoke suite runs with 2 workers against remote sites because Clerk's Development rate limit tripped on the L3 production smoke.

After Demo Day (not planned now): manual dark/light toggle, Path Builder time horizons, Admin redesign, wordmark/logo, search and filters, compare tray, Ari one question at a time.

## Decision log
- Dec 6: schedule, lane split, "landing dark / app light", Sample routes Option A with the three renames, two docs only. (Lance)
- Dec 6 (Lance approved): colors (Balanced Slate `#5F6B76` / `#8D9AA4`, teal text `#1FB5A7`, teal fill on dark `#00A496`, errors `#B3261E` / `#FF8A80`); mobile bottom nav = 5 items (Explore, Compare, Routes, Ask Ari, More; More = Build my stack, About, Admin if authorized); fonts = **Manrope for headings + Atkinson Hyperlegible Next for body and numbers (tabular), two fonts, not Inter**; program card keeps its current checkbox pattern, selected = outline + checkmark; scope.md (route renames) and motion.md updated; CLAUDE.md pointer added; Phase 1 pulled forward from Tue Dec 8 to Sun Dec 6.
- Dec 6: smoke runs against a remote site (preview, production) use 2 Playwright workers instead of Playwright's default (5 on a 10-core Mac); local runs keep the default. Reason: Clerk Development rate limit tripped on the L3 production smoke.
- Dec 6 (Lance): U21's key-moment pin rules replace the ones first planned (see the U21 section).
- Dec 10 (Lance): Compare Where it led may show "about N%" on hover, tap or keyboard focus only (never by default, never to Ari); edges "under 1%" / "over 99%"; popover colors. Exception noted in scope.md and DESIGN-SYSTEM.md. Branch b-chart-percent, log docs/logs/chart-percent.md.
- Dec 14 (Lance): selected look is teal (2 px `--selected` ring + light `--selected-fill` + check, one shared style), the focus ring is the same teal, and every clickable card and chip hovers with the Sample routes tabs' lift. Branch b-select-style, log docs/logs/select-style.md, screenshots docs/design/select-style/.

---

## Phase 1 plan: switch the app to the new tokens in one pass, without breaking pages

**Idea: old names point to new values first.** The app already uses shadcn token names everywhere (`text-primary` 38 uses in 21 files, `bg-card` 40, `text-muted-foreground` 90, `font-heading` 36). Phase 1 changes what those names *mean*, not which names the pages use. No page file is edited except where listed. Today's palette is already close (background `#F7F5F0` vs `#F6F5F0`, primary `#B45309` vs `#995000`, secondary `#0F766E` vs `#00796F`, dark background `#0F1419` vs `#101820`), so the visual change is small and safe.

**Steps (small commits, each one builds and passes tests):**
1. **Tokens** (`src/app/globals.css`): replace the oklch values with the DESIGN-SYSTEM hex values for both `:root` and `.dark`. Add `--action`, `--action-foreground`, `--teal-text`, `--edge`, `--focus` and register them in `@theme inline`. `--path-*` untouched. One commit.
2. **Fonts** (`src/app/layout.tsx`, `globals.css`): `Manrope` + `Inter` through `next/font/google`; `--font-heading` and `--font-sans` point at them; Atkinson and Space Grotesk removed. `.num` tabular-numerals utility. Check the build and the page weight (variable fonts, latin subset).
3. **Focus** (`globals.css`): one global `:focus-visible` rule (3 px solid `--focus`, 2 px offset). Remove `focus-visible:ring-3 focus-visible:ring-ring/50` from the 18 places it appears (a mechanical edit in `button.tsx`, `input.tsx`, `textarea.tsx`, `AppShell.tsx`, `SiteHeader.tsx`, `CompareToggle.tsx` and others), because the current ring is about 2.0:1 on the light page.
4. **Button** (`src/components/ui/button.tsx`): default variant switches to `--action` fill with `--action-foreground`; hover lift, press, shadow; new sizes `action` (52 px) and `action-lg` (56 px mobile) are **added**; the existing sizes stay, so dense admin rows keep working. Radius 16 px for the new sizes only. Pages move to the new sizes in their own lane.
5. **Card primitive** (new `src/components/ui/card.tsx` or a `.card` class): 20 px radius, padding, hairline plus shadow, a `selected` state (outline plus a checkmark slot). Not applied to pages yet.
6. **Error color**: `--destructive` gets the new values (text and icons), which fixes the current ~3.5:1 error text in `ShareReport`, `ProgramForm`, `PendingReportRow` and the inputs, with no edits to those files.
7. **Motion constants** (`src/lib/motion.ts`, `src/app/globals.css`, `docs/design/motion.md`): page enter 200 ms with a 6 px move; hero 1,000 ms; chart reveal and Ari status as new constants. `PathChart.tsx` timing is **not** touched in Phase 1 (Lane B owns it).
8. **Mobile bottom nav shell** (`src/components/AppShell.tsx`, `src/lib/appShell.ts`): the four items (Explore, Compare, Routes, Ask Ari) in a `<nav aria-label="Main">` shown only below `md`; the "Menu" slide-over is removed on phones; the sidebar stays on desktop. Content padding at the bottom so nothing hides behind it. (The labels and About placement need Lance's answer, see DESIGN-SYSTEM section 11.)

**Files touched:** `src/app/globals.css`, `src/app/layout.tsx`, `src/components/ui/{button,input,textarea}.tsx`, `src/components/{AppShell,SiteHeader,CompareToggle}.tsx` (focus classes), `src/lib/{motion,appShell,siteLinks}.ts`, `docs/design/motion.md`, plus the focus-class edits in the other files from `grep ring-ring/50` (class-string changes only). **Not touched:** `src/lib/projection/**`, `src/lib/ari/**` logic, `compare/actions.ts`, `prisma`, auth, `PathChart.tsx`, `PathBuilder.tsx`, page layouts.

**Tests that would change (each needs Lance's OK and a logged reason):**
- `src/lib/__tests__/appShell.test.ts`: the label list and Admin-last order if nav labels change ("Browse" → "Explore", "Sample routes" → "Routes"), the nav item count, and the new bottom-nav assertions. This is the only unit test tied to nav labels.
- `e2e/about.spec.ts`: `getByRole("navigation", { name: "Main" }).getByRole("link", { name: "About" })`. Passes unchanged if both navs are named "Main" and only one is visible, and if About stays in the sidebar on desktop. Needs the same check at 390 px if About moves.
- `e2e/smoke.spec.ts` and `e2e/program-card.spec.ts`: depend on heading text, link names ("Browse programs", "Compare →") and the program card's DOM (`article`, `p[2]`). **No change in Phase 1** (no copy or structure edits); they are the regression net.
- No unit or e2e test asserts a color, class or font, so token changes break nothing by themselves.
- New tests: contrast table as a Vitest test (pairs and minimum ratios, pure functions, no dependency), `.num` / token presence is not tested; bottom-nav visibility test in Playwright at 390 px and 1280 px.

**How I'll check it at 390 px and 1280 px:**
1. `npx vitest run`, `npx tsc --noEmit`, `npm run lint`, `npm run build`.
2. Playwright script (not committed): every route (`/`, `/programs`, a program, `/compare` demo trio, `/routes`, `/stack`, `/about`, `/navigator` signed out, `/sign-in`) at **390 × 800** and **1280 × 800**, light, screenshots into `docs/design/references/phase1/`, plus: no horizontal overflow (`scrollWidth <= innerWidth`), one visible `<nav aria-label="Main">`, Tab walk shows a visible 3 px ring on the first 10 stops, Reduce Motion emulation shows no movement.
3. Contrast test (above) green for all 52 pairs, with the proposed values.
4. Local smoke on 3002 (`SMOKE_REQUIRE_ARI=1`), then the Vercel preview smoke, then Lance's visual check before any merge.
5. Rollback: each step is its own commit, and the token step alone restores the old look by reverting one file.

**Risks:** a font swap changes text widths (a few cards may wrap differently, so we check every page); the translucent ring removal touches many files (mechanical, but we review the diff); the bottom nav takes screen height on small phones (content gets bottom padding, checked at 320 px).

---

## U21: Sample routes redesign (done, PR #38, live)

_What follows began as the plan; where the build differs, the text below says what shipped._

**Goal (Option A):** one road at a time, with tabs for the three roads; three key-moment pins on the chart; big totals (Year 1, months with no income, how it ended); the month-by-month list folded behind "See it month by month"; a small totals strip that compares all three. Renames: Stipend chaser → **Short-term income**, Slow and steady → **Steady training**, Smart stacker → **Combined pathway**. Clearly fictional. Route data and numbers unchanged.

**Layout in words:**
- Top: the "Sample data, not real opportunities. Fictional routes." label, h1 "Routes", one line of intro.
- A tab row ("Short-term income", "Steady training", "Combined pathway"), each tab 48 px tall, `role="tablist"` with arrow-key support; on mobile it scrolls sideways inside its own box, never the page. The selected tab has an amber cushion with dark text.
- One road card below: name, the fictional person ("Tomas Reyes (fictional)") and the one-line tagline.
- Three **big totals** (28/32 tabular): Year 1 earned (the sum of months 1 to 12), months with no income, how it ended (Job / No job / Still in training, words, not color).
- The month chart: the 12 bars on the shared scale (same scale across all three roads, so switching tabs is honest), with **numbered pins** at up to three key moments, plus a "Key moments" list right under the chart giving each pin in words ("Month 3: First month with no income", that month's amount and note). Pins carry text in the list, not just color or shape. **Current pin rules (Lance approved):** in this order, how it ended, then the first job, then the first month with no income, then the biggest month-to-month change (the earlier month on a tie), then the first month home only as a filler; one moment per month, at most three. Picks: Short-term income months 3, 4, 12; Steady training 1, 7, 12; Combined pathway 2, 8, 12.
- "See it month by month" (a `<details>` element): the existing list (Month n: $x, program names, note).
- Below: a **totals strip** with all three roads side by side (name, Year 1 earned, months with no income, ending), no ranking, no "best", no highlight of a winner. A tap on a strip item switches the tab.
- Footer line: "Fictional routes built from sample data. Not a promise."

**Logic (core logic rule: tests first, red then green):**
- `keyMoments(route)`: a pure function in `src/lib/routes/keyMoments.ts` that picks up to three months from the route data by the pin rules above and returns `{ month, kind, text }` (amounts and notes copied from the route; nothing invented). Numbers come only from the route data. Tests: all three roads, a route with no income at all, an under-12-month route, ties (earliest month wins), out-of-order months.
- `routeSummary` is reused as is (`totalCents`, `noIncomeMonths`, `ending`). It is not changed.
- The shared scale `maxCents` is reused from today's `RoutesView`.

**Files I'd change or add:**
- Edit `src/lib/routes/sampleRoutes.ts`: the three `name` strings only (ids stay `stipend-chaser`, `slow-and-steady`, `smart-stacker`, so no links break). Edit `src/lib/routes/types.ts`: the comment example.
- Add `src/lib/routes/keyMoments.ts` and `src/lib/__tests__/keyMoments.test.ts`.
- Rewrite `src/components/RoutesView.tsx` (tabs, big totals, chart with pins, folded list); add `src/components/RouteTotalsStrip.tsx` and a small client component for the tab state (the page stays a static server page; the tab state needs the client).
- Edit `src/app/routes/page.tsx` (intro copy only).
- Edit `docs/scope.md` (the three route names, with Lance's OK) and `docs/prompt-log.md`.
- Not touched: `src/lib/projection/**`, Ari, `compare/actions.ts`, `prisma`.

**Tests:**
- New: `keyMoments.test.ts` (above); a render test with `renderToStaticMarkup` (no new dependencies): the three new names appear, the old names do not, one `h1`, the totals show the numbers from `routeSummary`, no `%`, the folded list is a `<details>` with all 12 months, the strip lists all three roads with no "best".
- Changed (needs Lance's OK, reason "rename and layout change"): `sampleRoutes.test.ts` only if it asserts a name; today it does not (its test titles mention the old names, which I would update). `routeSummary.test.ts` unchanged.
- New e2e (no Ari, no database): `/routes` at 390 px and 1280 px: the three tabs, arrow keys switch road, the totals change with the tab, "See it month by month" opens the 12-month list, no sideways scroll, the totals strip is visible.

**How it uses the new tokens:** surfaces `--card` with the 20 px card radius; tab selected = `--action` cushion with `--action-foreground`; big totals in the pay-figure style (Inter 700, tabular); bars in one neutral color (Midnight / Canvas at the `--edge` contrast), **not** the Path Builder colors, so Sample routes is never mistaken for a ranking; pins use `--primary` (Burnt Amber on light) with text labels; supporting text `--muted-foreground`; focus ring `--focus`; motion: the bars reveal once in 400 to 600 ms (opacity and transform only, none under Reduce Motion), no counters.

**Dependencies:** Phase 1 must be merged first (tokens, button sizes, focus, bottom nav).

## Hallmark fixes (Dec 11, 2026, branch b-hallmark-fixes)
Decisions (Lance): one selection style everywhere = 2 px ring in the focus color + a check, never an amber fill
(`src/lib/selectedLook.ts`); one page heading = Manrope 700, 28 px phone / 36 px desktop (`src/lib/pageHeading.ts`);
44 px tap targets; Ari's card uses `--ari-violet` (#6D4AE0 / #A99BFF); landing pay chip outlined; program page labels
sentence case with "Add to compare" its one amber button. Compare spacing tightened so 200 px of chart stays on the first
screen. Log: docs/logs/hallmark-fixes.md.

## Coming-soon samples (Dec 15, 2026, branch a-coming-soon-2)
Lance's review: /whats-next/reroute-inside and /whats-next/route-sharing show a non-working sample in the My Route
preview's look (Card, pill, PREVIEW_H2, OffButton), not just a title and a sentence. Reroute Inside: a "My release
plan" card (3 steps) and two sample tips. Route sharing: a sample shared route (3 sample programs, Months 1–9),
"What's shared" and "Never shared". One off button each: OffButton's new `ariaOnly` mode (aria-disabled, focusable, no
handler, "Not working yet" beside it; label 4.65:1 light, 5.61:1 dark). My Route and Flyer Drop keep `disabled`.

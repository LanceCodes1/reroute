# Round 2, part A: bugs, then a page guide (Tue Dec 8)

**Task (Lance):** branch `a-r2-bugs` from `origin/main` (9a12b29). Fix the Browse click bug and the sidebar gap; give Browse cards a soft colored shadow; propose 2 wordings for the "Share what happened" job question (no change); try to reproduce the /ari reload on reroutenav.com (read only); build a "Show me how" page guide. No database changes. Compare, the Ari page and Build my stack's own files are untouched. `globals.css` is untouched.

## 1. Browse: clicks navigated with 3 picked
- **Cause (proven by clicking on reroutenav.com, Chromium):**
  - With 3 picked, the other cards' Compare boxes got `pointer-events-none`. A click on one fell through to the card's stretched link, the title link's `::after` covering the whole card, and opened that program's page.
  - The stretched link also made every click on a card's text or empty space open the program.
- **Not reproduced:** a click on the title, the tip, the gaps or the page background going to /compare itself.
  - I probed a grid of points at 390 (touch), 1024 and 1280, and after Compare → Back. Only the Compare button and the sidebar's own Compare item went to /compare.
  - One related case, seen in the probe: on a phone (iPhone touch emulation), a tap on the bar's empty area next to the Compare button went to /compare. The browser moves a tap that lands near a link onto that link (Chromium "touch adjustment").
  - That this is what the tester saw is a guess. The bigger button gives less empty area around it to mis-tap.
  - WebKit (Safari) isn't installed here, so it wasn't tried.
- **Fix:**
  - The program name is now the card's only link; the stretched link is gone.
  - A full card's Compare box now shows a not-allowed cursor and ignores the click.
  - Compare sits beside Clear at 52 px with a soft amber glow when 2 or 3 are picked. There's no glow under Reduce Motion, and the Compare button is the only thing in the bar that goes to Compare.
- **Test changes (Lance approved: Browse tests that relied on the old click behavior):**
  - `programLayout.test.ts`: the stretched-link check now expects no stretched link.
  - `program-card.spec.ts`: "clicking the card body opens the program page" now stays on Browse, and the name opens the page. "With 3 picked, a disabled Compare label opens that program" now does nothing.
  - Each has a dated reason in the file.

## 2. Sidebar gap
- **Cause (from the code, confirmed by a failing test on production):**
  - The header (56 px) scrolls away, and the sticky sidebar is `100dvh − 3.5rem` tall.
  - Once you scroll, a 56 px strip of page background shows under it.
  - In dark mode the page has the same midnight color, so only light mode showed it. The new test fails on production in light mode only, at both 1024 and 1280.
- **Fix:** a navy column (`data-sidebar-column`) as tall as the page holds the sticky sidebar, and the single right border moved to it. The sidebar itself is unchanged.

## 3. Browse cards
- Every program card has a soft teal-tinted shadow at rest in light mode and a soft amber one in dark mode. This is set on program cards only, through the Card's own `--shadow-card`.
- Hover and keyboard focus use the shared `.lift-within`. Program cards get a lighter glow (`--shadow-lift`, amber at most 0.35 vs the landing's 0.55), so they stay calmer than the landing.
- **Flag:** the lift is still the shared 2 px, the same as the landing. Making it smaller would mean editing `globals.css` and an existing theme test, so I didn't. Under Reduce Motion there is no lift, but the soft glow stays, since a glow isn't motion.

## 4. "Share what happened": the job question (no change made)
- Today: legend "Did you get a job within 90 days of leaving?", answers Yes / No / Not sure. It saves `jobWithin90Days` = yes / no / unknown.
- Proposal A: "After you left the program, did you start a job within 90 days (about 3 months)?"
- Proposal B: "Did you get a job within 3 months (90 days) after leaving the program?", with the hint: "Any job counts. 'Not sure' is fine; it isn't counted as a no."
  - The hint matches the code: unknown answers are left out of the counts, not counted as no.
  - "Any job counts" needs Lance's OK, since the code doesn't define what kind of job.

## 5. Ari reload on reroutenav.com (read only)
- **Method:**
  - Headless Chromium at 1280. I opened `/ari` and set a marker on the page; a hard reload would wipe it. I waited 15 minutes without a click and logged every navigation, page request, router refresh and console error.
  - I ran it twice, signed out and signed in (the smoke test user), with no ask sent.
- **Signed out, not reproduced:**
  - The marker held at every minute through 15.
  - There were 0 navigations or page requests after the first load, and no errors. The only console lines were the known Clerk development-keys warning and "No available adapters", both at load.
- **Signed in, not reproduced:**
  - The marker held at all 10 checks across about 30 minutes of clock time. This Mac slept twice during the run (a 60 s wait took 600 s, then 710 s), so the run hit its time limit before printing its summary. The trace, kept on this Mac only, holds every check.
  - 0 requests to reroutenav.com after the first load.
  - The only traffic was Clerk's session refresh about every 44 seconds. All of those returned 200, except the last one, which was still pending when the run was stopped.
- **Proven:** in a visible desktop Chromium tab, /ari doesn't reload or refresh itself over 15 minutes, signed out or signed in. That held even across machine sleep.
- **Not tested, and a guess:**
  - A phone or Safari. WebKit isn't installed here.
  - A tab left in the background. Phone browsers and Chrome's Memory Saver can discard a background tab and reload it when you come back, and that looks like "it reloaded itself".
  - To pin it down: ask the tester which device and browser, and whether the tab was in the background.

## 6. Page guide
- **Code:**
  - `src/components/PageGuide.tsx` is the one shared component.
  - `src/lib/guide/{browse,compare,ari,stack,routes}.ts` hold one steps file per page, and `src/lib/guide/index.ts` maps each exact path to its guide.
  - `AppShell.tsx` places it by route, so no page files were edited.
- **Look:**
  - A small "Show me how" pill with Ari's sparkles icon, 44 px tall.
  - From md up it's level with the title, on the right of the page's own column.
  - On phones it's a slim row just above the title, pulled up into the page's top padding, about 24 px net.
- **Behavior:**
  - Closed until asked. It opens a non-modal panel: "How this page works", 3 numbered steps with the real control names in bold, and "Got it".
  - Got it and Esc close it and return focus to the button. A tap outside or moving to another page also closes it.
  - No backdrop and no focus trap, so the page keeps working. Under Reduce Motion it appears with no fade.
- **Truth check:** `pageGuide.test.ts` fails if a step names a control whose label isn't in that page's source files. I also read each page to confirm the step describes what it does.
- **Draft wording, for Lance's approval:**
  - **Browse:**
    1. Check **Compare** on 2 or 3 programs you want to look at.
    2. Tap **Compare →** at the bottom of the screen to see them side by side.
    3. Tap a program's name to read all about it.
  - **Compare:**
    1. The **Path Builder** chart shows each program's projected pay over time.
    2. Tap **Ask Ari about these** to hear the trade-offs in plain words.
    3. Open **See all the details** for pay, where it led and effort.
  - **Ask Ari:**
    1. Ari explains the programs listed here. It won't pick one for you.
    2. Signed in: type your question, then tap **Ask Ari**.
    3. No account: answer the quick questions if you like, then tap **Get my quick summary**.
  - **Build my stack:**
    1. Under **First program**, pick a program and the month you'd start.
    2. Do the same under **Second program**.
    3. Your first year appears below. Open **See it month by month** for each month's pay.
  - **Sample routes:**
    1. Pick a road at the top, like **Short-term income**.
    2. Tap a card under **Turning points** to see what changed that month.
    3. **All three side by side** shows each road's first year at a glance.

## Checks
- Red first:
  - The new unit tests failed (6 failed, and the guide's test file couldn't load) before the code.
  - The new e2e specs run against production (old code) gave 22 failed, 7 passed. The 7 that passed check things that already worked: the name link, the sidebar in dark mode, and no guide on other pages.
- Green:
  - `tsc` clean, lint clean, 1,912 unit tests pass, and the build is clean.
  - Local production build on port 3100 (port 3000 belonged to someone else and was left alone):
    - the new and changed specs: 32 of 32 passed;
    - 28 affected specs, each run at 390 and at 1280 with 2 workers: 482 passed, 2 failed.
- The 2 failures (neither caused by this change):
  - `about.spec.ts:4` at 390: it looks for About in the Main nav, but on phones About lives in More. It's a desktop-only spec forced to 390 by my run, and it passed at 1280.
  - `u48-ari-clear.spec.ts:162` at 390: it fails the same way on production (main without this change), 2 of 2. Already failing at 390, and it passed at 1280.
- Screenshots were checked at 390 and 1280: the guide doesn't overlap any title, there's no sideways scroll, the bar is fine, and the sidebar reaches the bottom after scrolling.
- **Pre-existing, not touched:** from md up, the fixed Compare bar spans the full width, so it covers the bottom of the sidebar, including its "Sidebar" toggle, while programs are picked.

## Review (fresh reviewer, read-only)
- **High:** none.
- **Fixed (medium):**
  1. The /compare and /ari steps named buttons that aren't there when nothing is picked. Each guide can now hold steps for its empty state, chosen when it opens: "No programs picked yet." and "Tap **Choose programs**, check Compare on 2 or 3, then tap Compare →." A unit test checks these labels too.
  2. Esc anywhere on the page closed the steps and pulled focus back. Now Esc that another control already used is ignored, and focus returns to the button only when it was inside the steps.
  3. The guide sat outside every landmark. It is now a labelled "Page help" region.
- **Fixed (low):**
  - `aria-haspopup="dialog"` on the button.
  - Routes steps no longer bold the section headings (Turning points, All three side by side) as if they were buttons.
  - The Compare button keeps its glow on hover; checked by e2e at 1280.
- **Not changed (low):**
  - Each guide's title offset is written per page. If another lane changes a page's top padding, the button can drift off the title row.
  - The taller Compare bar still fits inside the list's 112 px bottom space.
- **Checks after the fixes:**
  - Unit tests: 1,918 pass. tsc and lint clean; build clean.
  - New tests (empty-state steps, Esc outside, Page help region, hover glow): failed first, then passed alone.
- **Machine sleep:** this Mac slept repeatedly overnight on battery (pmset: Sleep, then brief DarkWake), and every e2e rerun after the fixes stalled. The failures were waits that ran past their limit, a different set each run, and the server answered in 0.1 to 0.4 s.
  - The one assertion failure (Compare with nothing picked) passed alone in 2 s.
  - A clean awake rerun of the affected specs after the fixes is still owed, plus preview smoke.

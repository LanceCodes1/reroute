# U39: Ask Ari gets its own page (Tue Dec 8, 2026, W12)

**Prompt (Lance):** Branch `b-u39-ari-page` from origin/main (after U36 shipped as tag `demo-safe-2026-12-07j`).
- New page /ari: reads `?ids=` like Compare. It shows the picked program names, a link back to that comparison, the Sample data label and the existing Ask Ari panel, reworded to fit.
- No ids: use the 2–3 programs picked in this tab. If there are none, use the demo trio, labeled as an example, with Choose programs.
- Ask Ari in the sidebar and the phone nav goes to /ari and is highlighted there.
- Compare: one "Ask Ari about these" button on the first screen with the same ids, replacing the panel and Jump to Ari.
- The line above the form: "Signed out: a quick summary. Signed in: live answers from Ari." One main button.
- Signing in from /ari returns to the same /ari address with its ids.
- Must-holds: /ari is in the proxy matcher (test first), /ari has `maxDuration = 30`, and nothing changes in Ari's prompt, checks, limits or numbers.

**What changed:**
- `src/app/ari/page.tsx` (new):
  - Sample data label, the h1 "Ask Ari", and a card with "Asking about N programs", the names, and "Back to this comparison".
  - Then the panel. Sign-in returns to `/ari?ids=…`.
  - Missing or extra ids get the same notes as Compare. Fewer than 2 programs shows "Pick 2 or 3 programs to ask Ari about." with Choose programs.
  - `maxDuration = 30`.
- No ids: `src/components/TabPicksGate.tsx` (new) reads this tab's picks.
  - 2 or 3 active picks: it replaces the address with `/ari?ids=…`, so the back link and sign-in carry the ids.
  - Otherwise: the demo trio, with "Example: you haven't picked programs yet, so Ari will talk about these three." and an outline Choose programs.
  - The server render, and any visit without JavaScript, show the example.
- `src/lib/ariPage.ts` (new): the links, the return address, the access line, and `tabPicksForAri` (active picks only, 2 or more).
- `src/proxy.ts`: the matcher adds `/ari`. The Ask Ari action now POSTs to /ari and calls `auth()`. `/compare` stays.
- `src/lib/appShell.ts`: Ask Ari goes to `/ari` (sidebar and phone nav), and `/ari` highlights Ask Ari.
- `src/components/AskAriPanel.tsx`:
  - Its heading is now "Your questions", because the page's h1 is "Ask Ari".
  - "the numbers above" became "how these programs compare".
  - The access line sits above the sign-in invite and the form.
  - Still one amber button: the invite when signed out, Ask Ari when signed in.
- `src/components/CompareView.tsx`:
  - The panel and Jump to Ari are gone. "Ask Ari about these" (amber, sparkles icon) sits in the header row.
  - It is a 44 px tap area holding a 36 px pill that overflows the row like the back link does. A full 44 px row cost 18 px of chart at 1024×640 (102 of the needed 120).
  - The section gap is 12 px on wider screens, so the pill clears the chips by 4 px.
  - The notes helpers are exported for /ari. Nothing else on Compare changed.
- `src/components/JumpToAri.tsx` deleted. `src/app/compare/page.tsx` no longer builds a return address.

**Not changed (flag):** the quick summary's own sentence still says "a plain readout of the numbers above" (`src/lib/ari/fallbackAnswer.ts`, pinned by `fallbackAnswer.test.ts`). On /ari the numbers are inside the answer, not above it. Changing it means changing that test, so it needs Lance's OK.

**Tests first (red, then green):**
- `src/app/ari/__tests__/ariRoute.test.ts`:
  - The matcher contains `/ari` (it failed on its own before the matcher changed) and keeps the old entries.
  - `maxDuration` is 30 and leaves at least 5 s past Ari's budget.
- `src/lib/__tests__/u39AriPage.test.ts`: links, encoding, the return address, tab picks (2–3, active only), the access line, and the nav highlight on /ari.
- `e2e/u39-ari-page.spec.ts` (16):
  - The page contents.
  - The access line sits above the form, with one amber control.
  - The sign-in return address.
  - The example, and asking about it.
  - Tab picks.
  - Nav and Compare's button at 390 and 1280.
  - 44 px controls with no sideways scroll at 390 and 1280.
  - Keyboard.
  - Reduce Motion.

**Existing tests changed (Lance-approved categories, each the same check):**
- Ari on Compare moved to /ari:
  - `ari-deadline`: the address, the intercepted POST path `/ari`, and the h1 "Ask Ari".
  - `ari-invite`: the address, and the return address `/ari?ids=…`.
  - `ari-outcomes`, `ari-rules`, `ari-signed-in`: the address. The signed-in test now also proves Clerk runs on /ari.
  - `compare-layout`: the explainer label, privacy line and folded note are checked on /ari. The summary labels stay on Compare.
  - `smoke`: Compare → "Ask Ari about these" → /ari with the same ids. The sign-in link returns to /ari.
- Jump to Ari became Ask Ari about these (`compare-demo`):
  - Keyboard at 390 and 1280: it opens /ari with the same ids, and the Ask Ari heading is in view.
  - Reduce Motion: the button is on the first screen, and Ask Ari is in view at once.
  - Focus-on-heading no longer applies: it is a new page now, not a jump within one.
- Nav (`appShell.test.ts`): Ask Ari's address is `/ari` (2 lines).

**Checks:**
- tsc and lint clean, build OK, Vitest 1,476 passed.
- Local Playwright (production build): 135 passed, 1 skipped, 0 failed.
- Before the 36 px pill, one run failed `demo-polish` (102 px of chart at 1024×640). It was fixed by the layout change above, not by changing the test.

**Screenshots:** `docs/design/references/u39/`:
- `ari-{390,1280}.png`
- `ari-example-{390,1280}.png`
- `compare-top-{390,1280}.png`

**Fresh reviewer:** no HIGH flags. Fixed:
- MEDIUM: the moved deadline test now also checks that /ari's real error page (the root "Something went wrong on our side.") never shows.
- LOW: an unused class on Compare's button.
- LOW: "Loading your programs…" is now announced (role="status").

Left (LOW, flagged):
- After "Ask Ari about these", focus starts at the top of the new page (Next's default and route announcer), not on the heading.
- Signing in from the example comes back to `/ari?ids=<demo trio>` without the "Example" label.
- With tab picks, the example flashes briefly before the move to `/ari?ids=…`.

**Stopped (Dec 8) after merging the latest origin/main (0321a75, U37 #61; no conflicts).**
- tsc clean. Vitest: 1,530 passed, 1 failed.
- The failure: `src/lib/__tests__/homeAndFirstStop.test.ts:32` (added by Lane C in U37) pins the exact matcher text `["/navigator/:path*", "/sign-in/:path*", "/compare"]`. Lance's must-hold adds `"/ari"`, so the two conflict.
- Changing that test isn't in the approved list, so I stopped and am asking.
  - Suggested change: the same guard, but with `"/ari"` added to the expected list. It still checks no redirect or rewrite, and that the matcher has no "/".
- Not pushed. No PR and no preview smoke yet. The local Playwright 135/1/0 was before the merge.

**Lance approved (Dec 8):**
1. `homeAndFirstStop.test.ts:32`: `"/ari"` is added to the expected matcher list. The rest of the guard is kept.
2. `src/lib/ari/fallbackAnswer.ts`: "the numbers above" became "the numbers" (wording only). Its 3 pinned lines in `fallbackAnswer.test.ts` were updated to match.
3. The 36 px pill inside a 44 px tap area is fine.

**Checks after the main merge:**
- tsc and lint clean, build OK, Vitest 1,531 passed.
- Local Playwright (production build): 151 passed, 1 skipped, 0 failed.

**PR #65 opened** (preview https://reroute-git-b-u39-ari-page-lance-codes-1.vercel.app/ari).

**Ship attempt (Dec 8), stopped.**
- Tag `demo-safe-2026-12-08c` appeared after about 34 min (0823cd4, #64). I merged origin/main with no conflicts.
- Lance-approved move: the two "Ari's note" tests in `e2e/form-edges.spec.ts` now open `/ari?ids=` with the same programs and the same checks.
- tsc and lint clean, Vitest 1,653 passed, build OK.
- Local Playwright (production build): **164 passed, 1 skipped, 1 failed**.
  - The failure: `e2e/u36-stack-detail.spec.ts:47`, "Add to compare shares the Programs page's picks and bar, both ways". After clicking "← All programs", the Programs page was still showing its "Loading programs…" fallback, so the checkbox "Compare Gold Coast Solar Fellowship" wasn't found within the 5 s wait.
  - Neither U39 nor the merged #64 changes the Programs page or that flow. It looks like a slow local load, but I can't prove that without a rerun.
- Per the rule I didn't rerun. Not pushed. No preview smoke, no merge, no tag `08d`. U44 not started.
- Lance approved 5 solo runs of `u36-stack-detail.spec.ts:47` (one worker, local production build, test unchanged): **5 of 5 passed** (2.6 to 5.9 s). Counted as passed: a slow Programs load, not a wrong result.

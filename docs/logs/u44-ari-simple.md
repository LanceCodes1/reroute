# U44: make Ari simple (Tue Dec 8, 2026, W12)

**Prompt (Lance):** Testers were lost: too many questions at once, and they didn't know what Ask Claude would do. Branch `b-u44-ari-simple` from origin/main (a83be72, tag `demo-safe-2026-12-08d`).
1. /ari: a centered page. The heading, then Lance's one line, then the program names (small), then the situation box (always open) with Ask Ari right under it. The three tap questions fold into one closed dropdown. The access line, the AI-explainer note and the privacy note stay.
2. Ask another AI: "Open in Claude ↗" / "Open in ChatGPT ↗", the leaves-Reroute line, and three question choices that type the question in through `?q=`. It still copies the question as the backup. Nothing personal goes in, and no logos.
3. Under the Path Builder chart: what Light, Medium and Heavy mean, using the code's exact cutoffs.

**What changed:**
- `src/app/ari/page.tsx`:
  - The column is narrower (`max-w-2xl`) and centered. The heading and Lance's line (`ARI_INTRO_LINE` in `src/lib/ariPage.ts`) are centered.
  - The program names are small pills (14 px), centered, with "Back to this comparison" under them. The example label and Choose programs are unchanged.
  - The Sample data label line is untouched.
- `src/components/AskAriPanel.tsx`:
  - Order: the AI-explainer note, the access line, the sign-in invite (signed out), then the situation box (always open, with its count and the privacy note under it), then Ask Ari.
  - Under the button is the closed dropdown "Answer 3 quick questions (optional)". Its radios stay inside the form, so folded answers are still sent (e2e proves it). Its own note says "Your answers go with your next ask."
  - The panel's visible heading "Your questions" became a screen-reader heading, because Lance's line now explains the page.
  - Still one amber button: the invite when signed out, Ask Ari when signed in.
- `src/lib/askOutside.ts`:
  - `OUTSIDE_CHOICES` (three questions, each ending "Don't pick one for me."; the first is the existing ask).
  - `buildOutsideQuestion(input, choice)` uses the same facts and label. The default output is unchanged, and the existing tests pass untouched.
  - `outsideHref` (`claude.ai/new?q=` / `chatgpt.com/?q=` + `encodeURIComponent`).
  - `OUTSIDE_LEAVES_LINE`.
  - The 90-days ask says "Use only the facts given here, and say when something isn't known."
- `src/components/AskOutside.tsx`:
  - Radio cards (first selected) and the leaves-Reroute line above the two links.
  - "It also copies the question, so you can paste it if it isn't typed in."
  - The copied status says "Copied too. If Claude didn't fill it in, paste it there."
  - The fallback text area stays. No images or icons.
- `src/components/CompareView.tsx`: builds the three questions on the server from the same facts (`toAriInput`), with no note or answers.
- `src/lib/projection/projectPath.ts`: the cutoffs are named constants (`EFFORT_MEDIUM_FROM = 20`, `EFFORT_HEAVY_FROM = 35`), and `effortLevel` is exported. Behavior is unchanged.
- `src/lib/pathChart/effortText.ts` `EFFORT_KEY`, shown under the chart in `PathBuilder.tsx`: "Time it takes: Light is under 20 hours a week, Medium is 20 to under 35, Heavy is 35 or more. For a program shorter than a week, its total hours decide the level."
  - **Flag:** Lance's draft said "Medium is 20–34". The code uses `< 35` on hours that can be fractional (for example 34.5 is Medium), so the words say "20 to under 35" to match exactly.

**Tests first (red, then green):**
- `src/lib/__tests__/u44AriSimple.test.ts` (12):
  - The intro line.
  - The three choices: their order, the same facts and label, each ask at the end with "Don't pick one for me.", and the 90-days "Use only the facts given".
  - Ari's number guard and the nothing-personal check for every choice.
  - The links' encoding and the leaves line.
  - The effort cutoffs at 19.9, 20, 34.9 and 35, and the key text.
- `e2e/u44-ari-simple.spec.ts` (5):
  - The /ari order and centering at 390 and 1280, the closed dropdown, the kept notes, small names, 44 px controls and no sideways scroll.
  - Folded answers still counting.
  - Each Ask another AI choice typing in its own question, the first one selected.
  - The effort key under the chart.

**Existing tests changed (Lance-approved categories, none weaker):**
- Opening the dropdown first: `ari-deadline`, `ari-signed-in`, `smoke`, and two spots in `u39-ari-page`.
- The note being open already:
  - `ari-deadline`, and `form-edges` (`openNote` no longer clicks).
  - `compare-layout`: "hidden, then click, then visible" became "visible at once", which is the new behavior.
- Ask another AI wording and links:
  - `askOutsideView.test.ts`: the labels, `?q=` with the exact first question, the leaves and backup lines. A three-radio check was added.
  - `ask-outside.spec.ts`: the labels, and the copied message. The opened tab's `q` must equal the copied question exactly. It is compared decoded, because the browser re-encodes `'` as `%27`.

**Checks:**
- tsc and lint clean, build OK, Vitest 1,665 passed.
- Local Playwright (production build): 167 passed, 1 skipped, 3 failed on the first run:
  - 2 were my new `ask-outside` URL assertion, comparing the raw address (`'` vs `%27`). Fixed to compare the decoded question; that spec then passed 3/3.
  - 1 is the local Ari daily limit Lance accepted (the preview smoke is the Ari gate).

**Screenshots:** `docs/design/references/u44/`:
- `ari-{390,1280}.png`
- `ask-another-ai-{390,1280}.png`
- `effort-key-{390,1280}.png`

**Fresh reviewer:** no HIGH flags. Left for Lance:
- MEDIUM: the key's wording ("20 to under 35", plus the under-a-week sentence) differs from Lance's draft "20–34". This is the flag above.
- MEDIUM: an effort line could look off next to the key in rare cases. Hours round for display, so 34.6 hrs/week shows "35 hrs/week · Medium", and a program under a week shows "Hours not specified · … · Heavy". No sample program does this today. A fix would change how effort hours display (and its tests), so it isn't done here.
- LOW: a long question makes a long link. Measured on the local build, the demo trio's Claude links are 1,616, 1,634 and 1,693 characters (the three choices). The 4,000-character cap could reach roughly 6–12 KB encoded, which a site might refuse. The copy backup covers that.
- LOW: the two fold-open toggles ("Answer 3 quick questions" and "See the question") use the browser's focus ring. This was already true before.
- LOW: the 90-days ask says "the facts given here" (meets "use only the facts given").

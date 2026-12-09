# R2 part C: the Ari page and Build my stack (Tue Dec 8)

**Task (Lance):** signed-in /ari order; a line saying where the program chips came from, chips that look like labels; the explainer as plain centered text; a roomier, symmetric Ari card with a soft colored shadow; Build my stack panels in the site's own card style with a soft amber glow. No change to Ari's prompt, checks, limits or numbers; the server still decides who gets Ari. No database changes. Browse and Compare untouched. `globals.css` untouched.
- Branch `c-r2-ari` from `origin/main` (U51 is already in main).
- Files: `src/components/AskAriPanel.tsx`, `src/app/ari/page.tsx`, `src/components/StackBuilder.tsx`. Styling is Tailwind classes only.

**1. Signed-in order** (`AskAriPanel.tsx`)
- One form, in this order: "Answer 3 quick questions (optional)" (open, nothing folded), "What do you want to ask Ari?" with its hint and privacy line, then one Ask Ari button.
- The same single `submit` handler and the same `ask` call as before, so one press sends the note and the answers together. The words for the questions, the note label, hint and privacy line are unchanged.
- Signed out keeps the two cards (sign-in card, then the quick-summary card with its open questions).

**2. Chips** (`ari/page.tsx`)
- One plain line above the chips: "The programs you picked", or "Example: you haven't picked programs yet." (it replaces the longer example sentence).
- The chips are flat labels: a quiet `--muted` fill, 6 px corners, no outline, no pill, no shadow, no pointer cursor. They were bordered pills.

**3. Explainer note**
- Plain centered text in the heading color (`text-primary`, the same color as the page's h1), Manrope, no border, no fill, no padding. It is still the panel's direct `<p>` child.

**4. Ari card**
- 24 px radius (like the landing's Meet Ari panel), 2 px border in the same teal-to-violet blend, equal padding on all sides (24 px, 32 px from sm up; it was 20/24), and a soft teal glow over the card shadow. The glow is outside the card, so text sits on the plain `--card` color.
- Nothing on it lifts. Only the buttons and links inside it do, as before.

**5. Build my stack** (`StackBuilder.tsx`)
- The two program panels and the result use the site's card style: `--card` fill, a 1 px `--border` hairline, the shared card shadow plus a soft amber glow (`rgb(255 191 71 / 0.4)`). The teal-violet edge is gone.
- Same steps 1 and 2, numbers and words.
- The now-unused `.stack-panel` rule is still in `globals.css` (I left it because of the "avoid globals.css" rule). Nothing uses it. Removing it is a one-line cleanup for whoever owns that file next.

**Test changes (Lance approved these four areas; each has its reason as a comment at the change)**
- `u48-ari-clear.spec.ts`, signed-in order: the test now checks questions, then note, then Ask Ari (was note, Ask Ari, folded questions). Same checks otherwise: 44 px, privacy note, no sign-in card, no signed-out flash, the note-to-button gap under 140 px. The "folded answers still count" test lost its fold and unfold clicks; it still proves the answer and the note both go in the one ask.
- `u51Polish.test.ts` and `u51-polish.spec.ts`, the stack panel's look: `stack-panel` and the teal glow became the card style and the amber glow. Same strength: both panels glow the same, the glow is outside only, roomy padding, never lifting, steps 1 and 2.
- The chips' look and the explainer note's look had no existing test to change. `release2-contrast.spec.ts` (AA of the signed-out cards and the explainer) passes unchanged.
- `ari-signed-in.spec.ts` and `ari-deadline.spec.ts` still click the "Answer 3 quick questions (optional)" text before choosing a radio. That text is a heading now, so the click does nothing and the tests still pass. Left alone. Not run: `ari-signed-in` makes a real Ari call and writes a row.

**New tests (written first)**
- `src/lib/__tests__/r2Ari.test.ts`: 11 checks. 8 failed first (order, folded details, chip line, chip look, explainer look, card padding and glow, stack card style); the other 3 (signed out keeps its cards, one form, one button) were already true.
- `e2e/r2-ari.spec.ts`, 14 tests, light and dark at 390 and 1280:
  - chips: the line comes before them; no border, shadow, pill, pointer or control inside; 4.5:1 text;
  - explainer: centered, same color as the h1, no box, 4.5:1;
  - card: equal padding of 24 px or more, 24 px radius, teal glow, centered, no movement on hover, no sideways scroll;
  - example line when there are no picks;
  - stack: 1 px neutral border, amber glow and no teal, roomy, step badges, no movement on hover, 4.5:1 label text;
  - signed in (Clerk test user, nothing sent to Ari): questions above note above one button, and Tab goes from the last question to the note to the button;
  - Reduce Motion: nothing on the Ari card or stack panels animates.

**Results** (local production build on port 3002)
- Final results are in the block below.

**Note on the first local build:** a first `npm run build` left the `ari-glow` keyframes out of the CSS, so the existing "sign-in button glows 3 times" check failed (3 of 3). Building main's three files gave the keyframes; rebuilding mine gave them too, and the check passed. I could not reproduce the missing keyframes. It looks like a one-off stale build, not this change, but I have no proof of the cause.

**Screenshots (outside the repo):** `/Users/lancegonzalez/Projects/reroute-r2-ari-screenshots/`, 12 files: Ari signed out, Ari signed in, and Build my stack, each light and dark at 390 and 1280.

**Final results**
- vitest 1899 passed (135 files); tsc and lint clean; build clean.
- Affected specs on the local production build, 2 workers: 172 passed (r2-ari, the Ari specs, release2-contrast, compare-layout, the stack specs, theme, keyboard-motion, demo-polish, u43-frame, bottom-nav, programs-layout).
- Not run: `ari-signed-in.spec.ts` (a real Ari call and a database row) and the full smoke.

**Reviewer (fresh, task text verbatim):** no high flags.
- Medium, for Lance: the Ari card keeps the teal-to-violet 2 px edge, copied from the landing's Meet Ari panel (item 4). Item 5 says that kind of edge felt off on Build my stack, so /ari and the stack now differ. Not changed; Lance decides.
- Medium: `.stack-panel` in `globals.css` is unused. Already noted above.
- Low: the stale "open the dropdown first" click in `ari-signed-in` and `ari-deadline`. Already noted above.
- Low: the reviewer didn't see the contrast checks; `r2-ari.spec.ts` asserts 4.5:1 for the chips, line, explainer and stack labels in both modes.
- Removed (Lance's OK, after a repo-wide grep): the unused `.stack-panel` rule and its comment in `globals.css`. Only logs, comments and tests that assert it is absent still mention it. The Ari card keeps its teal-violet edge (Lance's decision).

# U48: clear Ask Ari (Tue Dec 8, 2026, W12)

**Prompt (Lance):** Signed out, people can type a note, but Ari never gets it. Branch `b-u48-ari-clear` from `origin/b-u44-ari-simple`.
- Signed out: two clear cards.
  - Card 1: "Sign in to unlock Ari's full answers", "Ask your own question and get an answer about these programs.", and the amber "Sign in to ask Ari" (back to the same /ari page and programs). A soft glow pulses 3 times, then rests; none with Reduce Motion. No typing box.
  - Card 2: "No account? Get a quick summary", the 3 tap questions open, and an outline "Get my quick summary".
- Signed in: the typing box first ("What do you want to ask Ari?"), Ask Ari under it, the 3 questions folded below.
- Keep the AI-explainer note. The privacy note shows only next to the typing box. Don't flash the wrong version while sign-in loads. The server still decides who gets Ari.
- No change to Ari's prompt, checks, limits or numbers. No database change. PR only.

**What changed:**
- `src/lib/ariInvite.ts`:
  - Lance's wording as constants.
  - `ariPanelMode({ isLoaded, isSignedIn, waitedTooLong })` returns "loading", "signed-out" or "signed-in". `showAriInvite` and `ARI_INVITE_LINE` are gone.
  - `ARI_AUTH_WAIT_MS = 8000`: if Clerk never loads, the signed-out cards show after 8 s so the quick summary still works.
- `src/components/AriSignInCard.tsx` (replaces `AriSignInInvite.tsx`): card 1.
  - The glow is `motion-safe:animate-[ari-glow_1.8s_ease-in-out_3]`, with the keyframes in `globals.css`.
  - The glow is box-shadow only, keeps the button's own shadow, and doesn't run with Reduce Motion.
- `src/components/AskAriPanel.tsx`:
  - Kept for every visitor: the AI-explainer note, and the access line (Lance's U39 words).
  - A `data-ari-mode` block that shows one of three things:
    - **Loading:** "Checking whether you're signed in…". This is also what the server sends, so the wrong version never flashes.
    - **Signed out:** card 1, then card 2 (a form with the ids, the taps and the outline button). There is no note field, so nothing typed is lost.
    - **Signed in:** the note form with the new label, its count and the privacy note, Ask Ari, then the folded questions.
  - The result area is unchanged, except:
    - Signed out, the quick summary no longer carries its own sign-in link (card 1 stays, so there is exactly one).
    - That link (for a session the server didn't see) now uses `ariSignInHref`.
    - Signed out, the waiting line says "Building your quick summary…" (Ari never sees it).
- The server action, `src/lib/ari/**`, Ari's prompt, checks, limits and numbers, and the database are untouched.

**Tests first (red, then green):**
- `src/lib/__tests__/u48AriClear.test.ts` (7): the mode logic (no flash while loading, the 8 s fallback), Lance's wording, and card 1 (one amber link to the given address, motion-safe glow, no inputs).
- `e2e/u48-ari-clear.spec.ts` (9):
  - Signed out at 390 and 1280: the card order, the return address, the questions open, the outline button, no typing box, no privacy note, one amber button, 44 px, no sideways scroll. The signed-in version never appears, not even in the server HTML (a recorder installed before load).
  - The glow: exactly 3 iterations, box-shadow only. Under Reduce Motion there are no animations.
  - The quick summary uses the taps, and card 1 stays as the only sign-in link.
  - Loading: Clerk's script is held, so neither version shows; then it shows signed out, and the only modes seen are loading and signed out.
  - Signed in at 390 and 1280:
    - The box first, Ask Ari under it, the questions folded, and the privacy note next to the box.
    - No sign-in card, and the signed-out version never appears.
  - Signed in, folded answers count: the ask is blocked, and its body holds the folded answer and the note.
- `e2e/helpers/ariSignedIn.ts`: `openAriSignedIn` (the same Clerk test user and retries as ari-signed-in), plus the mode recorder.

**Existing tests changed (Lance-approved categories; none weaker):**
- **Signed-out wording and buttons:**
  - The button names, everywhere they appear: "Ask Ari" (signed out) → "Get my quick summary"; "Sign in for Ari's full take" → "Sign in to ask Ari". Files: `ari-invite`, `ari-outcomes`, `ari-rules`, `smoke`, `u39-ari-page`, `u44-ari-simple`, `ari-deadline`.
  - The invite line → card 1's line (`ari-invite`).
  - The "open the dropdown first" step is dropped signed out, because the questions are open (`smoke`, `u39-ari-page`).
  - `ari-invite`: the invite used to step aside during the quick summary. Now the card stays and the summary has no link of its own. The check is still "exactly one sign-in link", and it now also checks the card is still there.
  - `ariInvite.test.ts`: tests 3 and 4 check `ariPanelMode` (was `showAriInvite`), and tests 5 and 6 check the new card's words and link.
  - `ari-deadline`: the pending label "Asking Ari…" → "Getting your summary…" signed out.
  - `ari-deadline`: "Quick summary" heading checks are now `exact`. The new card heading "No account? Get a quick summary" is also an h3, and the substring match caught it.
- **Tests that use the note box now run signed in (the existing test user), requests still blocked:**
  - `form-edges`: the two note tests.
    - Every action is still blocked.
    - The count starts after sign-in, because Clerk sends one action of its own then (also blocked).
  - `compare-layout`: the /ari half (privacy line and note).
  - `ari-deadline`:
    - The hung, 504 and normal tests stay signed out with the taps, so they keep the real late answer and the real normal answer.
    - Two new signed-in tests (hung and 504) keep the note checks. Only the Ari ask is held or failed, every other action is aborted (fail closed), and the held ask is aborted at the end.
  - `u44-ari-simple`: the /ari layout test keeps its page checks on the signed-out cards. Its note half and "folded answers still count" moved to the U48 spec, signed in. That move is stronger: the blocked request's body is checked.
  - `ari-signed-in`: one added check that the sign-in card is gone.
- **Lost check (flag):** "the note stays after a successful answer" needs a real signed-in Ari answer, which these tests may not send. The note is kept after a hang and after a failure (signed in, blocked), and the code never resets the note on success.

**Checks:**
- tsc and lint clean, build OK, Vitest 1,672 passed.
- Local Playwright (production build):
  - First full run: 170 passed, 1 skipped, 10 failed.
    - 6 passed alone on one worker: compare-layout chips, ask-outside ChatGPT, ari-outcomes, ari-invite, and 2 ari-deadline. They failed under load.
    - 3 were my own test mistakes, now fixed:
      - The non-exact "Quick summary" match.
      - Clerk's own post-sign-in action got held, so sign-in timed out.
      - That same Clerk action got counted in form-edges.
    - 1 was ari-signed-in: the local daily limit (accepted).
  - Second full run: **179 passed, 1 skipped, 1 failed** (ari-signed-in: "smoke user over today's limit", accepted).
  - After the review fixes, `ari-deadline`, `u48-ari-clear` and `ari-invite` were run again: 16 passed.

**Screenshots:** `docs/design/references/u48/ari-signed-{out,in}-{390,1280}.png`.

**Fresh reviewer:** no HIGH flags. Fixed:
- MEDIUM: the signed-in deadline tests passed other actions through. They now fail closed.
- MEDIUM: test 4's title didn't match what it checks. It is renamed and checks the slow-Clerk case.
- LOW: the signed-out waiting line said Ari was reading.
- LOW: the old result link didn't use `ariSignInHref`.

Left for Lance:
- If Clerk takes more than 8 s and then loads signed in, the panel switches from the cards to the typing box (a jump after 8 s).
- The glow briefly overrides the hover shadow while it runs. In dark mode (not shipped) the amber glow is close to the focus ring color.
- The access line ("Signed out: a quick summary. Signed in: live answers from Ari.") still shows. It repeats the cards signed out and is noise signed in. Remove it?
- `compare-layout.spec.ts` is also changed by U49 (the summary half). Whichever PR merges second will have a small conflict there.

## Follow-up (Lance, Dec 8): the access line is removed

- Lance: remove "Signed out: a quick summary. Signed in: live answers from Ari." The two cards replace it.
- Removed: the line in `AskAriPanel.tsx` and `ARI_ACCESS_LINE` in `src/lib/ariPage.ts`.
- Approved, only the checks for that line were removed:
  - `u39AriPage.test.ts`: its constant test.
  - `u39-ari-page.spec.ts`: its visible check. Test 2's "line above the first question" comparison is gone too; that test still checks the one amber button and the sign-in link.
  - `u44-ari-simple.spec.ts`: its visible check.
- Vitest 1,671 passed (one check fewer). tsc and lint clean.

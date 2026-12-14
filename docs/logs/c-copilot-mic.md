# Ari Copilot Phase 2: push-to-talk mic (branch c-copilot-mic, from c-demo-lines)

Plan approved by Lance Dec 12, with: the mic lives inside the sheet only, no separate mic on the spark.
- Browser speech recognition (Web Speech API). The recogniser is built and started only on a tap, so the mic permission is never asked for on load or when the sheet opens. A one-line note says the browser may send speech to its speech service.
- Mic button beside Send (signed-in only, hidden when the browser has no speech support). Hold (400 ms or more, counted from when the mic is really live) and release sends; a quick tap listens until the next tap; Enter/Space toggles. Live captions while listening. The spoken text goes through the same `send()` as typing: same /api/copilot, same caps and checks, cut at 200 characters.
- Esc while listening stops the mic first (sheet stays); closing the sheet, a page change, a hidden tab, or typing a message while listening all stop it and drop the half-heard words.
- No support: no mic, line "Voice isn't available in this browser. Type instead." Denied: "The mic is blocked. Type instead, or allow it in your browser settings." Silence / no mic / no network: a short plain line each. Reduce Motion: no pulse ring (only under no-preference); the filled button and "Listening…" say it.
- No schema, server or prompt change. Client only.

## Tests (first)
- Unit `speech.test.ts` (15, written red first): trimSpoken, getRecognitionCtor, speechErrorLine, micReducer.
- Browser `e2e/ari-copilot-mic.spec.ts` (8), fake SpeechRecognition and a stubbed /api/copilot (no real mic, no model): 390/1280 x light/dark happy path (mic not touched until tap, hold, live captions, one POST); one page with every case (tap toggle, keyboard, Esc, silent, 200-char cut, denied, Reduce Motion); no-support; signed-out; races. These browser tests were written before the component but I did not run them red before building it.

## Reviewer (fresh agent) and fixes
HIGH: a cancelled recogniser's late `aborted`/`end` events could corrupt the next session (shared refs). Fixed: every handler ignores a recogniser that is no longer current. Regression test (written first, failed on the old build, passes now).
MEDIUM: typing a message while listening lost the spoken words into a busy sender: now the mic is cancelled when a send starts. Letting go during a first-time permission prompt counted as a release: now a hold is measured from when the mic really started.
LOW: watchdog if a browser never fires `end` after stop (4 s); a missed pointer-up no longer carries over; fixed accessible name "Talk to Ari" with aria-pressed, plus a polite "Listening" announcement; the caption shows only what will be sent (200 characters).

## Checks (local build on port 3100; no preview or prod runs while Vercel was blocked, per Lance)
- tsc, lint clean; unit tests 2453 passed (2 live skipped); build clean.
- Full local smoke (SMOKE_REQUIRE_ARI=1, 2 workers, under ~/Projects/.smoke-lock): 569 tests, 564 passed, 2 failed, 3 skipped. Both failures were page.goto timeouts on the local server (compare-demo:128, release2-contrast:94); each alone 5 of 5 passed under the lock.
- Not done: preview smoke (Lance: not until he says), live exam (no prompt change). Not merged.

## Confirm step (Lance approved, Dec 13): #99 NOT merged; the mic no longer sends by itself
- Tap the mic: it listens with live words, and two 44 px buttons replace the mic: a check ("Stop and review") and a cross ("Cancel"). The check stops and puts the words in the text box (joined to anything already typed, max 300), editable; focus goes to the box. Only Send sends. The cross (and Esc) clears the words, stops, sends nothing; focus goes back to the mic. Closing the sheet, a page change, a hidden tab, or sending a typed message while listening still stop the mic and drop the words.
- Removed push-to-talk: hold-and-release and tap-again-to-send are gone, along with the hold timer and pointer-capture code (no longer needed). Keyboard: Enter/Space starts; focus moves to the check; Tab reaches the cross.
- Tests changed (reason: Lance approved, Dec 13; they pinned auto-send): in `e2e/ari-copilot-mic.spec.ts` the matrix happy path, the one-page every-case test and the races test now use the check/cross and assert nothing is sent until Send; added a cross test (390/1280 x light/dark), a join-with-typed-text case, and Tab order. The "slow permission prompt is not a release" case became "the buttons show at once and late words still land in the box". Unit tests (speech.test.ts) unchanged. No-support and signed-out tests unchanged.
- Written first: the new spec ran red (10 failed) against the old build, then 12/12 pass on the new build (local, port 3100, under the lock).

- Dec 13 (night): the #99 retest of keyboard-motion.spec.ts:73 and u43-frame.spec.ts:30 is paused by Lance until tomorrow. Smoke on 5357f86 was 592 passed, 2 failed, 6 skipped.

## Three fixes after Lance's mic test (Dec 14): still on c-copilot-mic, #99 not merged
1. The text box is a `textarea` (rows 1) that grows with its words up to about 4 lines (108 px), then scrolls, and shrinks back when cleared after Send. Enter sends, Shift+Enter is a new line (IME composing is left alone). Same look.
2. The mic listens through short pauses (`continuous`) and stops itself after about 3 s of silence, counted from the mic going live and from each new word; the silence stop works like the check (words go to the box, nothing sends). A tap on the check or cross still stops right away. The next tap appends to the words already in the box (it joins, never replaces; now pinned by a test). The confirm step and "nothing sends until Send" are unchanged.
3. Page changes: moving yourself (sidebar, header, any link) closes the sheet, clears the reply and Ari's history; Ari's own moves (its navigation action, the offer button, Back) are marked (`ariNav`, same page, within 8 s) and keep the sheet and reply. An answer that arrives after the person has already left the page is dropped (not shown, its action not run).
- Tests first: `e2e/ari-copilot-fixes.spec.ts` (textarea grow/shrink/Enter/Shift+Enter; user page change clears the reply and closes) and a "pauses and appending" case in `ari-copilot-mic.spec.ts` ran red (3 failed) on the old build, then pass. No existing test changed.
- Local (port 3100, under the lock): unit, tsc, lint, build clean; fixes + mic + ari-copilot specs 73 passed.

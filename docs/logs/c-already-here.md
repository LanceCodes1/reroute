# c-already-here (Dec 15)
- Step 0 prod repro (smoke user, /compare trio, money-fast phrase): model picked cashout, night-aide, coastline (not peer-support); offer href differed from the page. Lance chose Option B, Browse version.
- Commit 1 (mic): SILENCE_MS 3000 -> 5000 (Lance, Dec 15: 5 s pause). Only test touched: e2e mic "pauses and appending" (pauses 3.5 s, no-words wait 9 s). New unit pin micSilence.test.ts (red first).
- Commit 2 (Compare): on /compare, pick_programs and open_compare (2+ named) return code-built lines with Open Browse, picks set, never the model's sentence: already shown / "These pay early" / "Here they are". Off /compare unchanged. AriCopilot never renders an offer whose path+search is the current page (offerHere.isHere, unit-tested). 6 unit tests red first, then green. No existing test changed; prompt, checkReply, refusal, flyer rule untouched.
- Local: units 2668, tsc, lint, build clean; ari-copilot + mic + fixes + sheet specs 78 passed.
- COPILOT_LIVE=1: exam 32/32, none over 3 s (slowest 1129 ms); demo script (now 7 lines, #7 is the /compare money-fast case) 5/5 rounds. Ran live twice: the first run's console output wasn't captured (passed 2/2), the second with --disable-console-intercept is the recorded one.
- Preview smoke (full, SMOKE_REQUIRE_ARI=1, 2 workers): 680 passed, 0 failed, 11 skipped, 0 network errors.

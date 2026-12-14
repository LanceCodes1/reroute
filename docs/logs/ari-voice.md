# Ari talks back (Phase 3): branch b-ari-voice

Branch `b-ari-voice`, from origin/main `7bb2641`. Lance approved the plan on Dec 13, 2026, with these decisions:
1. `AriCopilot.tsx` gets only small hooks. Build on main, then merge main in after #101 and #99 ship.
2. Over today's cap, use the browser's own speech.
3. Over 200 characters, speak to the last full sentence; the full caption stays on screen.
4. The default is **Off**, and the picker remembers the choice per browser.

There is a stand-in for ElevenLabs everywhere. No live call was made, and `.env` was never read; Lance adds the key himself.

## What it does
- **What gets spoken:** Ari Copilot's replies only. Ask Ari's answers on /ari are never spoken, because they carry figures.
- **Controls:** a voice picker in the sheet ("Ari's voice": Savvy, Zion, Trinity, Off), Off by default and remembered in localStorage. Mute appears once a voice is picked: `aria-pressed`, it stops the sound now, and it is remembered.
- **Captions:** the reply text on screen is the caption, always shown.
- **How a reply is spoken:**
  1. `POST /api/ari-voice` asks ElevenLabs on the server (`eleven_flash_v2_5`, `mp3_44100_64`, 5 s limit).
  2. If there's no key, the call fails, the person is over the cap, the session expired or the network is down, the browser's own voice (`speechSynthesis`, en-US) says the same words.
  3. If neither is available, captions only.
- **Limits:** 20 spoken replies a Pacific day per person (Clerk private metadata key `voice`, no DB change). Also 8 a minute per person and 600 a day per instance, best effort; the ElevenLabs account quota is the hard stop.
- **Never says digits:** the spoken text must pass the Copilot's own `checkReply`, which rules out digits, $, %, spelled-out numbers and links. It is checked in the browser and again on the server, for the fallback voice too.
- **Off switch:** `VOICE_ARI_DISABLED=1` hides the controls, nothing is spoken (not even the browser's voice), and the route returns 404.
- **Motion:** none added, so Reduce Motion is unchanged.
- **Stops speaking when:** a new reply arrives, the sheet closes, the tab is hidden, the person mutes, or picks Off.

## Reviewer (fresh agent) and fixes
- **HIGH: the route would speak any text a signed-in user sent.** Fixed with a token.
  - `/api/copilot` now signs the words Ari produced: an HMAC over the text and an expiry, valid 10 minutes.
  - The key is derived from the server's Clerk secret with its own label (`voiceToken.ts`), so there's no new key to manage.
  - `/api/ari-voice` voices only text with a matching, unexpired token.
  - Lines with no token (the browser's own canned lines, such as "Okay, I took you back." and the offline line) go straight to the browser's voice.
  - This is a 3-line addition to Lane C's `src/app/api/copilot/route.ts`. `runCopilot` is untouched.
- **HIGH: a reply that navigated was cut off.** "Opening Compare…" plus a page change used to stop the sound. A page change no longer stops it; the sheet stays open across it. New e2e test.
- **MEDIUM: parallel requests could beat the 20/day cap.** The count is now saved before the ElevenLabs call, and a failed save means no call (fail closed). A truly atomic counter would need a schema change, so it isn't done.
- **MEDIUM: phones can block sound after a network wait.** One shared player is now unlocked with a silent clip on the person's first tap or key while a voice is on. If playback is still blocked, the browser's voice speaks instead. Not checked on a real iPhone.
- **LOW, fixed:**
  - Routes in the e2e are awaited, and a blocking net fails any voice request a test didn't stub.
  - The body is capped even without a length header.
  - The object URL is freed when the clip ends.
- **Left, flagged for Lance:**
  - A single sentence over 200 characters is shown but not spoken, as specified.
  - ElevenLabs keeps request text in its own history by default. Its no-logging option is enterprise-only.

## Lane notes
- `AriCopilot.tsx`, which is Lane C's file:
  - One prop: `voiceEnabled`.
  - One hook call.
  - One `<AriVoiceControls />` line.
  - The `Turn` type gains `voice`, which the ok/fallback `setTurn` also passes along.
- `AriCopilotMount.tsx`: passes the off switch.
- `/api/copilot/route.ts`: the token, as above.
- Lane C's open #99 (mic) touches `AriCopilot.tsx` too. Per Lance, merge main in after #101 and #99 ship.

## Tests (first) and checks
- **Unit:** `src/lib/voice/__tests__/` has voice (17), runVoice (12) and voiceToken (4) tests, all written red first.
- **Changes to my own new tests (none existed before this task, so none is an existing test):**
  - One fixture was lengthened because it was under 200 characters and so never tested the cut.
  - runVoice tests gained the token check and the save-before-call order, from the reviewer's HIGH and MEDIUM flags. These add strength.
  - The e2e Reduce Motion check measured in the same frame as a key press. It saw the site's own button color transitions already cut to 0.01 ms by the Reduce Motion safety net. It now checks "no keyframe animation and no transition over 0.01 ms", which is the site's Reduce Motion rule.
- **E2E:**
  - `e2e/ari-voice.spec.ts` has 13 tests: 390 and 1280 in light and dark, the default Off, remembered choice, audio plus caption, the browser fallback for no key, a failed call and the cap, no digits, the 200 cut, Mute, close, keyboard, Reduce Motion, a navigating reply, a line with no token, and the signed-out route.
  - The stand-ins cover /api/copilot, /api/ari-voice, audio playback and `speechSynthesis`. A blocking net fails any voice request a test didn't stub.
  - `e2e/ari-voice-off.spec.ts` (2 tests) is opt-in, with a VOICE_ARI_DISABLED=1 build and VOICE_OFF_BUILD=1.
- **Checks:**
  - tsc and lint are clean. Unit tests: 186 files, 2,477 passed, 2 skipped. The build is clean.
  - Local production build on port 3005, under `~/Projects/.smoke-lock`. I waited for Lane C's runs to free it, then deleted it when done.
    - `ari-voice.spec.ts`: 13 of 13, three runs in a row.
    - Full local smoke (SMOKE_REQUIRE_ARI=1, 2 workers): **555 passed, 28 skipped, 0 failed**, no retests.
    - Off-switch build: `ari-voice-off.spec.ts` 2 of 2.
- **No live ElevenLabs call.** I'll do one check only once Lance has added `ELEVENLABS_API_KEY` and says go.

## Dec 14: main merged in again (prep only, no PR, no smoke)
- Merged origin/main (31 commits behind) into b-ari-voice cleanly as `b275b93`. tsc and lint are clean. Unit tests: 188 files, 2,541 passed, 2 skipped. The build is clean.
- No Playwright or smoke this time (other lanes hold the lock). Voice ships after the mic (#99) and the Ari sheet fix, since all three touch `AriCopilot.tsx`. Merge main in once more then, and smoke before opening the PR.
- **Carry in after the mic ships** (from the recording branch b-demo-record, merge commit `a62a6a8`): Ari's speech stops when the mic starts listening, so Ari never talks over the person or hears itself.
  - `src/components/useAriVoice.ts`: add `stop: () => void` to the `AriVoice` type and return `stop` from the hook.
  - `src/components/AriCopilot.tsx`: `const voiceStop = voice.stop; useEffect(() => { if (mic.listening) voiceStop(); }, [mic.listening, voiceStop]);`
  - Also keep both sides in the sheet: the mic's ✓/✗ status lines, then `<AriVoiceControls voice={voice} />`.
  - Add a test for it then (mic starts while Ari is speaking → playback stops).

## Dec 14 (later): main merged in after #99 (mic) and #110 (sheet fix); the mic stops Ari's speech
- Merged origin/main as `39884e2`. One conflict, in `AriCopilot.tsx`. I kept all three sides:
  - the mic fixes (textarea, 3 s silence, appending, the sheet closing on the person's own navigation),
  - the sheet fix (solid violet surface, pinned title and field, only the reply scrolls; main's version, untouched),
  - voice (`useAriVoice`, then `<AriVoiceControls voice={voice} />` after the mic status lines).
- Carried in the voice-stop change from b-demo-record `a62a6a8` by hand. b-demo-record itself was not merged.
  - Test first: a new `e2e/ari-voice.spec.ts` test, "the mic starting stops Ari's speech". It was red on the merged build (the mic opened, but playback was not paused and the browser voice was not cancelled).
  - Fix: `stop` is now on `AriVoice` and returned by `useAriVoice`. In `AriCopilot`, an effect calls `voice.stop()` when `mic.listening` turns true. Then green.
- Checks: tsc and lint are clean. Unit tests: 191 files, 2,570 passed, 2 skipped. The build is clean.
- Local run on port 3005 under `~/Projects/.smoke-lock` (with a trap): ari-copilot, -mic, -sheet, -fixes, ari-voice and ari-voice-off gave 92 passed and 2 skipped. The skips are the opt-in off-switch build. Lock and port released.
- Preview smoke, run once on `5d9a3ec` under the lock (network 5 of 5 = 200, SMOKE_REQUIRE_ARI=1, 2 workers): https://reroute-git-b-ari-voice-lance-codes-1.vercel.app gave **615 passed, 30 skipped, 0 failed**, with no retests and no u43 flake. Stopped before merge for Lance.

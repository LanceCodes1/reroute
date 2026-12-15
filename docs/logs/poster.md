# b-poster: a still from the video as the story poster (Lane B, Dec 14, 2026)

Lance's ask: use the bus-stop still from the story video as the click-to-play poster, keep Play centered, and change nothing else in the layout.

- **File:** copied `~/Downloads/reroute-story-poster-bus-stop-1600x900.jpg` to `public/story/poster.jpg`. It is a 1600x900 JPEG, 164,167 bytes (under 200 KB). I did not re-encode it.
- **Code:** in `src/lib/storyVideo.ts`, `STORY_POSTER` is now `{ src: "/story/poster.jpg", alt: "A man at a Los Angeles bus stop at sunset, looking up as the bus arrives." }`. The `SHARE` import is no longer used there, so I removed it. `StoryPlayer.tsx` is unchanged, so Play stays centered over the same `bg-black/35` scrim.
- **Tests first:** `src/lib/__tests__/storyEmbed.test.ts`.
  - Approved test change: test 2 expected `/opengraph-image`. It now expects `/story/poster.jpg` and the exact alt text. Reason: **"Lance picked a still from the video, Dec 14."**
  - New test 2b: the file exists, is under 200 KB, is a JPEG, and its frame header says 1600x900.
  - Both failed before the change and pass after it.
- **Checks:**
  - tsc and lint are clean. Unit tests: 193 files, 2,582 passed, 2 skipped. The build is clean.
  - Local run on port 3005 under `~/Projects/.smoke-lock` with a trap. I waited for Lanes C and A first. The network check gave 5 of 5 = 200, and `/story/poster.jpg` served as 200 image/jpeg.
  - The landing, landing-flow, landing-hero-art, landing-road, landing-story and story-spot specs gave 74 passed. Lock and port released.
- **Screenshots:** in `docs/review/poster/`, at 1280 and 390, light and dark. `before-*` is production, with the share image as the poster. `after-*` is the local build, with the bus-stop still.
- **Preview smoke, run once** on `1d3523f` under the lock (network 5 of 5 = 200, SMOKE_REQUIRE_ARI=1, 2 workers) against https://reroute-git-b-poster-lance-codes-1.vercel.app: **625 passed, 30 skipped, 4 failed.**
  - All 4 failures are `e2e/round-3.spec.ts:177` (390 and 1280, light and dark). Line 198 looks up the poster by its old alt text, `getByRole("img", { name: /Story video poster/ })`. The new alt is Lance's exact sentence, so the image isn't found.
  - This is not a network or Ari failure, so it gets no retest. It is an existing test outside the approved change, so I STOPPED to ask Lance.
  - Proposed fix: match the new alt in that test, with the same reason ("Lance picked a still from the video, Dec 14"). I'd also update its line 176 comment ("share image as poster").
- **Approved by Lance:** `e2e/round-3.spec.ts:198` now finds the poster by the new alt, and the comment at line 176 now says the poster is a still from the video. Reason: **"Lance picked a still from the video, Dec 14."**
- **Rerun on the preview** at `62132de`, under the lock after Lanes C and A (network 5 of 5 = 200, SMOKE_REQUIRE_ARI=1, 2 workers). round-3, the landing specs and story-spot gave **86 passed, 0 failed**. The rest of the full smoke had already passed. Stopped for Lance's "ship it".
- **Ship (Lance, "ship it").** Merged origin/main (#116, Clerk badge) into b-poster. tsc and lint are clean. Unit tests: 2,583 passed, 2 skipped. The build is clean.
  - Local run on port 3005 under the lock: round-3, the landing specs and story-spot gave 86 passed.
  - My edited lock script was missing its trap, so the lock and server stayed up after the run. I removed my own lock (lane B, pid 92698) and stopped my own server (pids 92758 and 92777) by hand. Nothing else was touched.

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

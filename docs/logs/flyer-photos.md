# flyer-photos: three sample flyers as real-world photos

Branch `b-flyer-photos`, from origin/main `b22a31a`. Lance's task, Dec 12, 2026.

## Source images (checked by opening each one)
The three newest files in ~/Downloads, saved Dec 12 at 12:27–12:28 PM from Higgsfield, each 864×1152 PNG:

| Downloads file (prefix) | Shows | Became |
|---|---|---|
| `hf_20261212_201642_…` | Sunline Solar Install Bootcamp flyer on a wooden table (coffee cup, pen) | `sunline-solar-photo.jpg` |
| `hf_20261212_201534_…` | Lakeview Forklift & Warehouse Pathway flyer held in a hand at a bus stop | `lakeview-forklift-photo.jpg` |
| `hf_20261212_201359_…` | Northgate Urban Farm Crew flyer taped in a shop window | `northgate-farm-photo.jpg` |

The words on each photo match its clean flyer:
- Sunline: $3,000, 8 weeks, Pomona, sunline.example.org.
- Lakeview: $1,500 in 3 milestones, Inglewood, lakeview.example.org.
- Northgate: $400 a week, 10 weeks · 25 hours, Compton, northgate.example.org.

Each photo keeps the flyer's "Sample flyer — fictional program" footer.

## Files
- `public/sample-flyers/*-photo.jpg` were converted with sharp (mozjpeg, quality 86). Sizes: Sunline 177 KB, Lakeview 125 KB, Northgate 143 KB.
- **Flag:** the sources are only 1,152 px on the long side, so they stay at 864×1152. Upscaling to 1,600 px would add no detail. The test checks for "≤ 1,600 px".
- `*-photo-thumb.webp` were made the same way as harbor-lights-photo: 320 px wide, WebP quality 72, 16–22 KB each.
- The old clean PNGs and their thumbs stay in `public/sample-flyers`. `make-sample-flyers.mjs` still rebuilds the PNGs; it does not make the photos.
- `src/lib/flyer/sampleFlyers.ts`: the three entries now point at the photo JPEGs and thumbs, and their alt text says "a photo of … on a table / held in a hand at a bus stop / taped in a shop window". Ids, titles, order and `shows` are unchanged.

## Tests first
- New unit test `flyerSampleTray.test.ts` 4b. It checks that the three entries use the photo JPEG and thumb, the alt text starts with "a photo of", the file is real JPEG data under 400 KB with a long side ≤ 1,600 px, and the clean PNG still exists.
- It failed first: it expected `sunline-solar-photo.jpg` and got `sunline-solar.png`. It passed after the change.
- New opt-in pair check in `e2e/flyer-drop-live.spec.ts`, which runs only with FLYER_LIVE=1. For each pair it reads the clean PNG, then the photo, and soft-checks that the photo's pay type, amount, top of range, period, milestones, "How long it lasts" and info link equal the clean read. Save is never pressed and POSTs are blocked.

## Checks (local)
- tsc and lint are clean. Unit tests: 178 files, 2,428 passed, 2 skipped.
- Local production build on port 3005, with `~/Projects/.smoke-lock` taken. I waited for Lane C's run to free the lock, then deleted the lock when done.
  - `flyer-sample-tray.spec.ts`: 9 passed, 3 skipped (the signed-in navigator checks).
- **Live check not run yet.** FLYER_LIVE=1 needs `E2E_CLERK_NAVIGATOR_EMAIL`, which this checkout doesn't set, and .env files are never read.
  - All 3 pair tests stopped at that check before any Claude call. Nothing was read or sent.
  - To run it once, with the navigator test email and a local build on 3005:
    `FLYER_LIVE=1 E2E_CLERK_NAVIGATOR_EMAIL=<navigator test email> SMOKE_URL=http://localhost:3005 npx playwright test e2e/flyer-drop-live.spec.ts -g "reads like its clean flyer" --workers=1`
  - It makes 6 real Claude calls, which count toward the navigator's 20 a day.

## Live check (Lance OK'd 6 real Claude calls, Dec 12)
Run once against a local production build on port 3005, with the navigator test account set for that command only (.env never read) and `~/Projects/.smoke-lock` taken, then deleted. Save was never pressed. **3 passed in 29.7 s: every photo read the same as its clean flyer.**

| Pair | Pay | Length | Site |
|---|---|---|---|
| Northgate (window) | per_period · 400 · week | 10 weeks | https://northgate.example.org |
| Lakeview (hand) | milestone · 1500 · 3 milestones | blank (the flyer states no program length) | https://lakeview.example.org |
| Sunline (table) | total · 3000 | 8 weeks | https://sunline.example.org |

Clean and photo were identical in every checked field (pay type, amount, top of range, period, milestones, length, info link).

## Shipped (Dec 13, 2026)
- #100 was behind main (#96, #97 landed). Merged origin/main into the branch (no overlap with #100's files); tsc, lint, 2,444 unit tests and the build were clean; Vercel check green. Merged with a merge commit `7bb2641`. Prod deploy check passed; reroutenav.com serves `sunline-solar-photo.jpg` (200).
- Full prod smoke from a clean origin/main checkout on `b-log-100` (`prisma generate` first; network OK). Waited for Lane A's run to free `~/Projects/.smoke-lock`, took it, deleted it when done. SMOKE_REQUIRE_ARI=1, 2 workers: **541 passed, 26 skipped, 1 failed** (8.8 min).
- The one failure: `flyer-drop.spec.ts:211` (/navigator guide at 390 px, signed out): `page.goto: net::ERR_TIMED_OUT` loading /navigator, a slow-loading/connection failure. Retest rule: run alone 5×, 15 s apart, still under the lock: **5 of 5 passed** (both tests on that line each time). Clean by the retest rule.
- Tag `demo-safe-2026-12-13a` on `7bb2641` (13:45 Pacific), tag only.

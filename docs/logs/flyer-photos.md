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

---

# flyer-photos-2: Bridgeway and Open Door as photo flyers (Dec 13)

Branch `b-flyer-photos-2`, from origin/main `f613465`. PR #106. Lance's task, Dec 13, 2026.

## Sources (copied from ~/Downloads, not moved; each checked by opening it)
| Downloads file | Shows | Became |
|---|---|---|
| `Bridgeway-flyer-resource-fair.png` (1760×2336) | Bridgeway flyer held up in two hands at an outdoor resource fair | `bridgeway-photo.jpg` |
| `OpenDoor-flyer-lobby-screen.png` (1760×2336) | Open Door flyer on a lobby wall screen, people seated in front | `open-door-service-photo.jpg` |

The words match the flat flyers: Bridgeway $25/hr, 12 weeks · 30 hours a week, Bridgeway Community Partners · Los Angeles, bridgeway.example.org; Open Door "Paid program, ask about pay at the info session", 6 weeks · mornings, Open Door Family Works · Pasadena, opendoor.example.org. Both keep the "Sample flyer — fictional program" footer. The optional `*-clean-*` files were ignored.

## Files
- Resized to 1205×1600 (long side 1,600), JPEG mozjpeg q86: Bridgeway 213 KB, Open Door 174 KB. 320 px WebP q72 thumbs (19 KB, 13 KB).
- `sampleFlyers.ts`: only `file`, `thumb` and `alt` changed for the two entries ("a photo of … held up at a resource fair / on a lobby screen"). Ids, titles, order and `shows` unchanged. Flat PNGs and thumbs kept.

## Tests first
- `flyerSampleTray.test.ts` 4c failed first (expected `bridgeway-photo.jpg`, got `bridgeway.png`), then passed.
- New opt-in describe in `e2e/flyer-drop-live.spec.ts` ("reads like its flat flyer", FLYER_LIVE=1): one real reading per photo, compared to the flat flyer's printed values. `readDraft` gained an optional extra-fields list (for orgName); the #100 pairs are unchanged. Save never pressed, form POSTs blocked.
- Setup note: main added the lighthouse dev dependency, so this checkout ran `npm ci` (lockfile only) and `next typegen`.

## Live check (preview, Dec 13): 2 passed in 20.6 s
| Field | Bridgeway flat | Bridgeway photo | Open Door flat | Open Door photo |
|---|---|---|---|---|
| Pay type | hourly | hourly | not_specified | not_specified |
| Pay amount | 25 | 25 | (none) | (not on the form) |
| Length | 12 weeks | 12 weeks | 6 weeks | 6 weeks |
| Site | https://bridgeway.example.org | same | https://opendoor.example.org | same |
| Org | Bridgeway Community Partners | same | Open Door Family Works | same |

## Reviewer (fresh): no HIGH or MEDIUM. LOW notes, logged, not changed:
1. The check strips a trailing "/" from the site and ".00" from the amount, so it's slightly looser than exact; the read values had neither.
2. "25.0" would fail; stricter than the old `/^25(\.00)?$/`.
3. The flyers print the site without https://; the form adds the scheme, as before.
4. 4c checks the thumbs exist, not their size.

## Preview smoke (Dec 13, under ~/Projects/.smoke-lock, network 5/5 first)
SMOKE_REQUIRE_ARI=1, 2 workers, against the b-flyer-photos-2 preview: **562 passed, 28 skipped, 0 failed** (11.2 min). No retests needed. Lock deleted after.

## Shipped (Dec 13, Lance said "ship it")
- PR #106 merged with a merge commit: `301fe29` (branch was not behind main; checks unchanged since the preview run). Vercel prod: success.
- Prod smoke from a clean origin/main checkout (b-log-106, prisma generate first), under ~/Projects/.smoke-lock, network 5/5 first, SMOKE_REQUIRE_ARI=1, 2 workers: **562 passed, 28 skipped, 0 failed** (10.4 min). No retests, no network errors. Lock deleted.
- Tagged `demo-safe-2026-12-13e` on `301fe29` (tag only).

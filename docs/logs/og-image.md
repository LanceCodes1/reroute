# Share preview image (a-og-image, Lance, Dec 13)

reroutenav.com showed no preview image when shared on LinkedIn, Slack or iMessage.

## Change (tests first)
- `src/app/opengraph-image.tsx` and `src/app/twitter-image.tsx`: a 1200×630 PNG, drawn by `src/lib/og/shareImage.tsx`. It shows:
  - the Reroute logo (`public/brand/reroute-lockup-on-light.png`);
  - "See where paid programs actually lead." in Manrope Bold;
  - a small route line (decoration only);
  - "reroutenav.com";
  - a small amber "Sample data" tag.
- Light background, brand colors, AA: Midnight on Warm Canvas, Balanced Slate `#5F6B76` for the address (5.00:1), and a Midnight label on the Signal Amber tag.
- Font: Manrope Bold TTF (open license, from Google Fonts) at `src/assets/og/Manrope-Bold.ttf`. The image renderer can't use the site's woff2 fonts.
- `src/lib/shareMeta.ts`, spread into the root layout's metadata, so every page has the tags:
  - `metadataBase` https://reroutenav.com;
  - Open Graph: title, description, url "/", site name, website, en_US;
  - Twitter: `summary_large_image`, with title and description.
  - The image tags (`og:image`, `twitter:image`, size, alt) come from the two image files.
- Note: `og:url` is the home page on every page, because it's set once in the root layout as asked. A shared deep link still opens that link, but some sites may show reroutenav.com as the address.

## Tests
- `src/lib/__tests__/shareMeta.test.ts` (6) checks the exact words, the metadata fields, the layout using them, both image files existing, and AA for every color pair. It failed first (module missing), then passed.
- `e2e/share-preview.spec.ts` (5):
  - `/opengraph-image` and `/twitter-image` return 200, `image/png`, 1200×630;
  - `/`, `/programs` and `/compare` have `og:image` (https://reroutenav.com/opengraph-image…), its size and alt, `og:url`, and `twitter:card` = summary_large_image.
  - Red first against production (the images were 404), green on my port 3107.

## Checks
- tsc and lint clean; 2,507 unit tests pass (2 skipped); build clean. The Atkinson font-override warning also appears on main.
- Local specs on port 3107 (stopped by PID): share-preview, site-description, brand-kit-icons, landing, navigator: 16/16.

Screenshot: `docs/review/og-image/share-image.png`.

## PR #105 preview smoke (Dec 13): 3 failures, all in my new test (the test is too strict)
- Network 5/5. Under `~/Projects/.smoke-lock` (taken 21:30, deleted 21:46), `SMOKE_REQUIRE_ARI=1`, 2 workers: **584 passed, 3 failed, 6 skipped**, 0 network errors.
- The 3 failures are `share-preview.spec.ts:19` on `/`, `/programs` and `/compare`. Retested alone 5 times each: they fail every time.
- **Cause:** for the built-in `opengraph-image` and `twitter-image` files, Next.js ignores our `metadataBase` on Vercel and uses the deployment's own address: `VERCEL_BRANCH_URL` on previews, `VERCEL_PROJECT_PRODUCTION_URL` on production. This is in Next's `resolve-opengraph.js`. So on the preview `og:image` is `https://reroute-git-a-og-image-lance-codes-1.vercel.app/opengraph-image?…`: correct, and it loads. My test required reroutenav.com.
- The app is right; the test is wrong. Per our rule, it changes only with Lance's OK. Proposed: `og:image` and `twitter:image` must be absolute https URLs to `/opengraph-image` (or `/twitter-image`) on **this site's own address or reroutenav.com**. Not merged.

## Test change (Lance approved, Dec 13)
- `e2e/share-preview.spec.ts`: `og:image` and `twitter:image` must be absolute **https** URLs to `/opengraph-image` and `/twitter-image`, on **this site's own address or reroutenav.com**. Before, they had to be reroutenav.com.
- Reason: on Vercel, Next.js points the built-in image files at the deployment's own address (branch URL on previews, production URL on production), not at `metadataBase` (see above). Locally, with no Vercel variables, they use reroutenav.com. The other checks are unchanged (`og:url` stays https://reroutenav.com; the og:url trade-off is fine for now, Lance).
- Local run on port 3107 (stopped by PID): 5/5.

## PR #105 preview smoke rerun (Dec 13): clean
- At d63d63f, network 5/5, under `~/Projects/.smoke-lock` (waited about 11 min for Lane B's prod smoke; taken 22:24, deleted 22:36), `SMOKE_REQUIRE_ARI=1`, 2 workers: **587 passed, 0 failed, 6 skipped**, 0 network errors, no retests.
- Lance approved the share image: "ship it".

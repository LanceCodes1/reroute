# Flyer Drop: raised reading limit (a-flyer-allowlist, Lance, Dec 13)

## Why Lance hit "You've read 3 flyers today"
There are two flyer routes, and each keeps its own daily count in Clerk private metadata:
- **Admin · Navigator → Add from a flyer** uses `/api/flyer-drop`: navigators only, **20** a day (key `flyerDrop`).
- **Send a flyer** (`/flyer-drop`, linked from Browse, with the sample tray) uses `/api/flyer-drop/participant`: any signed-in person, **3** a day (key `flyerDropParticipant`).

The participant route applies the participant rules to everyone who uses that page, navigators included. So readings on the Send a flyer page (for example demo runs with the sample tray) count against 3, not 20. Nothing was broken; that page simply has the smaller cap.

## Change (tests first)
- `src/lib/flyer/flyerCap.ts`: `FLYER_RAISED_DAILY_CAP = 50` (fixed in code), plus `flyerPolicyFor(base, { userId, raisedIds })`. A Clerk user id that exactly matches an id in `FLYER_RAISED_LIMIT_USER_IDS` (comma-separated) gets 50. The route's own count key and rules stay; navigator-only stays navigator-only. Missing, empty or garbled config raises nobody.
- Both routes read `process.env.FLYER_RAISED_LIMIT_USER_IDS` on the server, with the user id from Clerk's `auth()`, never from the request.
- Unchanged: the *send* limit (3 flyers sent to a navigator a day, `FLYER_SEND_DAILY_CAP`) and Ari's own raised list (`ARI_RAISED_LIMIT_USER_IDS`).
- New `src/lib/__tests__/flyerRaisedCap.test.ts` (6 tests). All 6 failed first, then passed. They cover:
  - a listed id gets 50 on both routes;
  - an unlisted id keeps 3 or 20;
  - unset or empty config changes nothing;
  - exact match only;
  - the count check allows the 50th reading and stops the 51st.

## Checks
- tsc and lint clean; 2,501 unit tests pass (2 skipped); build clean.
- Flyer specs on my `next start -p 3107` (stopped by PID): flyer-drop, flyer-participants, flyer-sample-tray: **52/52**.

## For Lance: turning it on in Vercel
- Vercel → project **reroute** → Settings → Environment Variables → Add:
  - **Name:** `FLYER_RAISED_LIMIT_USER_IDS`
  - **Value:** your Clerk user id (several are separated by commas)
  - **Environments:** Production (and Preview if you want it on previews)
- Then redeploy (Deployments → the latest → Redeploy), because env changes only apply to new deployments.
- **Your Clerk user id:** Clerk Dashboard → the Reroute application → **Users** → click your account → the **User ID** (starts with `user_`, copy button next to it). Production uses Clerk's development instance, so look in that instance. It's probably the same id already in `ARI_RAISED_LIMIT_USER_IDS`, if you set that one up.

## PR #104 preview smoke (Dec 13)
- Network 5/5. Under `~/Projects/.smoke-lock` (taken 20:39, deleted 20:52; deleted on exit or interrupt), `SMOKE_REQUIRE_ARI=1`, 2 workers: **582 passed, 0 failed, 6 skipped**, 0 network errors, no retests. Not merged; waiting for "ship it".

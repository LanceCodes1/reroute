# u43-flake: the 390 px frame test

Branch `b-u43-flake`, from origin/main `dbb1a16`. Test-only change, approved by Lance (Dec 12, 2026).

## The flake
`e2e/u43-frame.spec.ts` "390 px › every app page: a slim full-width strip…" (was line 92) failed about 3 in 10 times.
- Most often at `/sign-in`, where the label's font weight measured under 700.
- Sometimes a null logo box (`Cannot read properties of null (reading 'y')`).

## Real cause (found before any change)
- `src/app/layout.tsx` wraps `AppShell` in Suspense, and the fallback is a full copy of the frame (`ShellFrame pathname={null}`).
  - The server sends that fallback after a pending marker: `<!--$?--><template id="B:n">`.
  - The real shell replaces it later. It is either streamed in, or rendered on the client after hydration. `/sign-in` is the client-rendered case, and it is slow because of Clerk.
- `page.goto` returns on `load`, which can come before that swap.
  - The test's locator can then resolve to the fallback's label or logo, and that node is detached a moment later.
  - A detached node's `boundingBox()` is null, which gives the logo failure.
  - Its `getComputedStyle().fontWeight` is `""`, and `Number("")` is 0. That is the "under 700" failure. The label really is bold (`font-bold`).
- Evidence:
  - A failure trace showed the logo locator resolved, and then its box read null about 200 ms later.
  - A probe on `/sign-in` showed the marker pending early, and the first `<header>` node was disconnected once the shell was ready.
  - The served HTML for `/sign-in` holds one label, inside the pending fallback.

## Fix (test only, no number changed)
- New `shellReady(page)` in the spec. It waits until the header's frame is no longer right after a pending `template[id^="B:"]` marker, with a 15 s cap. Then it waits for `document.fonts.ready`.
- Called after each `page.goto` in the 390 px "every app page" test. Every threshold is unchanged: weight ≥ 700, width ≥ 389, height ≤ 40, x ≤ 0.5, and no sideways scroll.

## Proof (local production build, port 3005)
- Before the fix, the test failed under load (8 workers, 40 repeats). The failures were a null logo box at `/routes`, plus Clerk 429s from the load itself.
- After the fix:
  - The test alone, 20 times, 1 worker: **20 passed, 0 failed**.
  - 6 workers × 40: 34 passed. All 6 failures were Clerk dev-instance 429 pages ("too_many_requests") caused by the parallel load, not the frame. None was a detach or weight failure.
  - The whole `u43-frame.spec.ts` once: 7 passed.
- tsc and eslint are clean. No preview or prod smoke, as asked.

## Follow-up: the 1280 px /stack gap check (Lance approved, Dec 12)
- Same `shellReady(page)` wait added after each `page.goto` in the 1280 px "every app page" test (the known `/stack` label-to-switch gap flake, 25.5 vs 24 px, logged Dec 10 in `docs/logs/chart-percent.md`).
- Why: that test also measures the frame right after `load`. The label's width depends on the fonts (a font swap moves its right edge), and the frame can still be the fallback copy that gets replaced. The wait measures only the final header with its final fonts.
- No number changed: the gap is still 4 to 24 px, header 56 px, weight ≥ 700.
- Honest note: the 25.5 px gap did not reproduce locally before the fix, so this run shows the wait is safe, not that it was the cause. If it ever shows up again in a smoke, it is logged, not retested into a pass.
- Proof (local production build, port 3005): the test alone, 20 times, 1 worker: **20 passed, 0 failed**. The whole spec once: 7 passed. tsc and eslint are clean. No preview or prod smoke.

## Shipped (Dec 12, 2026)
- Lance approved (test-only). #98 was up to date with main and its Vercel check was green; merged with a merge commit `b22a31a`. The prod deploy check on `b22a31a` passed (Vercel success; reroutenav.com 200).
- Full prod smoke from a clean origin/main checkout on `b-log-98` (`prisma generate` first; network check OK; no other Playwright run; `~/Projects/.smoke-lock` taken, then deleted): SMOKE_REQUIRE_ARI=1, 2 workers: **538 passed, 23 skipped, 0 failed** in 8.6 min. No network drops, no retests.
- Tag `demo-safe-2026-12-12b` on `b22a31a` (13:16 Pacific), tag only.

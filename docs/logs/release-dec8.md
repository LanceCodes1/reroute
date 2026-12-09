# Release Dec 8: #66–#70 as one PR

Lance's plan change (Dec 8): ship #66–#70 together instead of one at a time. Earlier test approvals still count. Lanes B and C are idle.

## Merge (branch a-release-dec8, from origin/main bcad410)
Merge commits, in order:
1. origin/c-u41-road (#66, 15f93d2): clean.
2. origin/c-u46-stack (#67, b2d2d11): clean.
3. origin/b-u44-ari-simple (#68, 115bb8b): clean.
4. origin/a-u43-frame (#69, a064b91): 2 conflicts, exactly the two Lance named.
   - `src/app/ari/page.tsx`: kept #68's centered layout (max-w-2xl, centered h1 and `ARI_INTRO_LINE`) and dropped #68's own label line. #69's single label in the app header covers /ari.
   - `docs/design/PROGRESS.md`: kept both sides (the U46 and U43 lines).
5. origin/a-u45-previews (#70, 4d2b007): clean.

No other conflicts, and no tests were changed in the merge.

## Local checks
- tsc and lint clean.
- vitest: 1805 passed (127 files). This includes U43's scan proving that only the header and the landing page write the label.
- Build OK. The new pages are static: /whats-next/flyer-drop and /whats-next/my-route.
- **Full local browser tests** (built app on port 3100, 3.5 min): **237 passed, 1 skipped, 3 failed.**
  - `ari-signed-in.spec.ts:14`: "smoke user over today's limit". This is the local Ari daily limit, accepted locally.
  - `smoke.spec.ts:7`: Compare was still showing "Loading comparison…" when the 5 s wait for Path Builder ended. Slow page.
  - `u39-ari-page.spec.ts:72`: /ari was still showing "Loading your programs…" when the 5 s wait for the address ended. Slow page.
  - **Retest** of the two slow-page tests, 5 times each, alone, one worker: **10 of 10 passed** (31 s).

## Fresh reviewer on the merge: no high, no medium
- **Both resolutions are correct.** Each PR's changes are present in the release. No page renders its own label any more.
- **Low, not changed** (Lance: don't change tests):
  - `stack.spec.ts:7`, `u40-routes-stack.spec.ts:70`, `about.spec.ts:9`, `sign-in.spec.ts:17` and `whats-next.spec.ts:37` look for the label anywhere on the page. They now pass because of the header label, which is where it lives.
  - `u43-frame.spec.ts` doesn't list the two new preview pages.

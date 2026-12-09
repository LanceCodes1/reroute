# Release 3: one combined test copy (Wed Dec 9, 2026)

**Prompt (Lance):** from main (`9a12b29`), create `b-release-3` and merge, in order:
1. `a-r2-bugs` (`98e072e`)
2. `b-r2-compare` (`538d5a2`)
3. `c-r2-ari` (`460a22d`)

Then:
- On conflicts, keep each lane's own `globals.css` block.
- Two approved guide wording changes.
- The full suite with 2 workers (retest rule), push, and the preview smoke with `SMOKE_REQUIRE_ARI=1`.
- STOP before merge. After "ship it": the production smoke on reroutenav.com, then the tag `demo-safe-2026-12-09a`.

## Merges

| Order | Branch | SHA | Conflicts |
|---|---|---|---|
| 1 | `a-r2-bugs` | `98e072e` | none |
| 2 | `b-r2-compare` | `538d5a2` | none |
| 3 | `c-r2-ari` | `460a22d` | none |

All four SHAs matched `origin` before merging.

**`globals.css`:** no conflict. The one change against main is Lane C's removal of the unused `.stack-panel` rule. That was Lance's OK after a repo-wide grep (`docs/logs/r2-ari.md`), so it is intentional. Braces balance (67/67).

## Lane A's Dec 9 rerun (recorded as asked)

At `98e072e`: **245 passed** locally, and **339 passed / 1 skipped** on its preview smoke.

## Guide wording (Lance approved)

- `src/lib/guide/compare.ts`, step 3: "Open **Program details: pay, length, who verified** for pay, where it led and effort." It was "See all the details".
  - **Reason:** R2 Compare renamed the fold. After the merge, `pageGuide.test.ts` ("every control a step points to is a real label on that page") failed, because "See all the details" no longer exists on the page. With the new wording it passes.
- `src/lib/guide/ari.ts`, the signed-in step: "Signed in: answer the quick questions if you like, type your question, then tap **Ask Ari**."
- **Guide tests:** none needed changing. No test pins either line word for word. `pageGuide.test.ts` checks the rules: 2 or 3 steps, ≤ 110 characters, plain words, and real labels on the page. Both new lines pass (83 and 88 characters).

## Checks

- tsc and lint clean. Vitest **1,940 passed**. Build OK.
- Full local Playwright (production build, 2 workers): **364 passed, 1 skipped, 0 failed**. No retests were needed.

## PR and preview smoke

- PR #81 to main. Vercel preview: https://reroute-git-b-release-3-lance-codes-1.vercel.app (built: success).
- Preview smoke, once, `SMOKE_REQUIRE_ARI=1`, 2 workers: **364 passed, 1 skipped, 0 failed**. `ari-signed-in` passed with Ari's live answer. No retests were needed.
  - Two "[Clerk Testing] FAPI request failed … Test ended." lines are background requests stopped when a test closed, not test failures.
- **STOPPED** before merge, waiting for "ship it". After that: the production smoke on reroutenav.com, then the tag `demo-safe-2026-12-09a`.

## Shipped (Lance: "ship it", Dec 9)

- PR #81 merged with a merge commit: `05425e1`. The Vercel production deploy succeeded, and reroutenav.com shows "Program details: pay, length, who verified".
- **Production smoke** (once, `SMOKE_REQUIRE_ARI=1`, 2 workers, reroutenav.com): **364 passed, 1 skipped, 0 failed**. `ari-signed-in` passed with Ari's live answer. No retests were needed. The same two harmless "[Clerk Testing] … Test ended." lines appeared.
- **Tagged** `demo-safe-2026-12-09a` on `05425e1`. Only the tag was pushed.
- Note: this log entry is on `b-release-3` after the merge, so it reaches main with the next PR.

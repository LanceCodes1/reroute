# U31b: Vercel time limit for Ask Ari (Mon Dec 7, 2026, W12)

**Prompt:** First push the local `a-next` log commit (0fc5783). Then branch `u31b-max-duration` from it and merge in the latest origin/main. The repo set no Vercel function time limit, and the slowest Ask Ari path is now about 20 s plus DB calls. Add an explicit `maxDuration = 30` where Ask Ari runs (checking the Next 16 guide for where it goes). Tests first if anything is testable. Run all checks, push, open a PR, run the preview smoke with SMOKE_REQUIRE_ARI=1, and stop before merge.

**Where it goes:**
- Ask Ari runs as a Server Action (`askAriAction` in `src/app/compare/actions.ts`), used only on `/compare`.
- The Next 16 guide (`route-segment-config/maxDuration.md`) says: "If using Server Actions, set the `maxDuration` at the page level". So it goes in `src/app/compare/page.tsx`, not in `actions.ts` (a `"use server"` file can export only async functions).
- `maxDuration` is still allowed with `cacheComponents` on (only `dynamic`, `dynamicParams`, `revalidate` and `fetchCache` were removed).
- No `vercel.json`; the limit lives in code.

**What was built:**
- `src/app/compare/page.tsx`: `export const maxDuration = 30;` with a one-line comment.
- Branch setup: `a-next` pushed (new remote branch, 0fc5783); `u31b-max-duration` made from it; origin/main (#47, U19) merged in cleanly.

**Tests (red, then green):**
- New `src/app/compare/__tests__/maxDuration.test.ts` (2): `maxDuration` is 30, and it leaves at least 5 s past `ARI_TIMEOUT_MS` (20 s) for the DB calls. Prisma and `loadComparison` are mocked so importing the page needs no database. Both red (`undefined`), then green.

**Verified (automated):**
- vitest: 1268 tests across 77 files, all pass
- `npx tsc --noEmit`: clean · `npm run lint`: clean · `npm run build`: passes, `/compare` still ◐
- `.next/server/functions-config-manifest.json` now lists `"/compare": { "maxDuration": 30 }`
- Smoke local: not run (one-line page config; covered by the preview run below)
- Smoke on preview (SMOKE_REQUIRE_ARI=1, PR #49): **65 passed, 1 skipped, 0 failed** (49.9 s). The skip is `navigator-crud.spec.ts` (`E2E_NAVIGATOR` not set, as in earlier runs). `ari-signed-in.spec.ts` can't skip under SMOKE_REQUIRE_ARI=1, so it passed. Rerun alone: Ari's take in 10.6 s, not the backup.

**Not verified:** the full 20 s timeout path under the new limit (it would need a slow model reply on purpose). The build manifest entry is the evidence that Vercel gets the 30 s limit.

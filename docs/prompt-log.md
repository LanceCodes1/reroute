# Prompt Log — Reroute

Milestone entries: what was asked, what was done, and what was verified. New entries go at the bottom of this file.

Earlier entries moved unchanged to [docs/logs/](logs/):
- S1 through C1 (Weeks 10–12; 35 entries, 1,037 lines): [prompt-log-2026-w10-w12.md](logs/prompt-log-2026-w10-w12.md)
- Data fill through U28 (Dec 4–6, 2026, W12; 22 entries, 1,050 lines): [prompt-log-2026-w12-dec4-6.md](logs/prompt-log-2026-w12-dec4-6.md)

## C-smoke: 2 Playwright workers against a remote site (Sun Dec 6, 2026, W12)

**Prompt:** When SMOKE_URL is a remote site (preview or production), run Playwright with 2 workers instead of 5; local runs keep the default. Also bring `docs/design/PROGRESS.md` up to date (U21 ticked, current pin rules, Phase 1 and U21–U25 and L3 status).

**Reason:** Clerk's Development rate limit tripped on the L3 production smoke (Dec 6): three tests got Clerk's own "too_many_requests" answer instead of our pages (58 tests on 5 workers, and every page load goes through Clerk). They passed on their own with one worker.

**What changed:**
- `src/lib/smokeWorkers.ts` (tests first, red against a missing module, then green): `smokeWorkers(url)` returns 2 for any remote host and `undefined` (Playwright's default, half the CPU cores, 5 on this 10-core Mac) for `localhost`, `127.0.0.1`, `::1`, no URL, or something that isn't a URL. A lookalike such as `localhost.evil.example` counts as remote. `playwright.config.ts` has `workers: smokeWorkers(process.env.SMOKE_URL)`; a test guards that line.
- `docs/design/PROGRESS.md`: phase checklist ticked (Phase 1, Phase 2 lanes, U21, L3, C5), the current key-moment pin rules replace the planned ones, a decision-log line for this change, and the open follow-ups. C5 is marked merged with its production smoke "not in the log yet" (the log has none for #43).
- Not touched: app code, tests' assertions, Ari, projection, prisma.

**Verified (automated):**
- New tests: `smokeWorkers` (6), red first, then green
- vitest: 1157 passing (71 files) · tsc: clean · lint: clean · build: OK
- Merged origin/main first (#43 C5 came in with no conflicts; #36 U28 is still open)
- Reviewer subagent (task text verbatim): no high. 3 mediums on PROGRESS.md wording (C5 "live" not proven → softened; "all merged and live" → qualified; #36 "still open" → checked with GitHub, it is open). Lows: the 5-worker default is machine-dependent (now stated), exact-match local hosts only (others just run slower), a config-wiring test (added).
- Smoke on preview (SMOKE_REQUIRE_ARI=1): "Running 61 tests using 2 workers" (the new setting at work); 60 passed, 1 skipped (N6); signed-in Ari's take (11.3 s); no Clerk rate-limit answers

**Verified (Lance):**

**Known limitations:**
- Remote runs are slower (2 workers instead of up to 5).
- Hosts like `0.0.0.0`, `foo.localhost` and LAN addresses count as remote and run with 2 workers.
- The setting only reads `SMOKE_URL`; running Playwright with `--workers` on the command line still overrides it.

## U5: Ari invite for signed-out visitors (Sun Dec 6, 2026, W12)

**Prompt:** On /compare, when someone is signed out, make the invite to Ari's full take clear and inviting: one short line on what Ari adds, plus a primary "Sign in for Ari's full take" button that returns to the same comparison. Keep the signed-out quick summary as is. Design system; no changes to Ari logic, `actions.ts`, the limit, projection or prisma.

**What was built:**
- `src/lib/ariInvite.ts` (tests first, 6 red then green across the file):
  - `ARI_INVITE_LINE` = "Sign in to get Ari's take: your answers explained in plain words."
  - `ariSignInHref(returnTo)` builds `/sign-in?redirect_url=…`. Only same-site paths come back; anything else returns to `/compare` (no open redirect).
  - `showAriInvite` is true once Clerk has loaded and the visitor is signed out. It's false while a quick summary is showing, because that answer has its own sign-in link (no duplicate link on the page). The invite comes back after Clear.
- `src/components/AriSignInInvite.tsx`: the line and a primary link (`action-lg`, amber, merged with `cn` so its text is 16 px like `<Button>`), full width on phones, side by side from `sm`.
- `AskAriPanel.tsx` shows it under the AI-explainer label, before the questions. Signed-out visitors can still ask for the quick summary, unchanged.
- It reads Clerk's `useAuth` in the browser, for display only; the server action still decides who gets Ari.
- **Lance's tweak (approved Dec 6):** signed out, the invite is the only primary (amber) button. "Ask Ari" (the quick summary) uses the outline style (`askAriButtonVariant`, tests first, 2 red then green). Signed in, or before Clerk has loaded, it stays the usual primary button. Screenshots retaken.

**Tests:**
- `ariInvite.test.ts` (8): the return link, same-site only, when the invite shows, no duplicate during the quick summary, the line, the primary link, and the Ask button's style signed out versus signed in or loading.
- New `e2e/ari-invite.spec.ts` (2), for the new invite:
  - Signed out: the line and exactly one sign-in link, whose return address decodes to this comparison's own URL; the invite link is amber and "Ask Ari" is the outline style (Lance's tweak); clicking the invite opens sign-in.
  - After the quick summary there is still one sign-in link (the summary's) and the line is hidden; after Clear the invite is back.
  - My first expectation was wrong: the page passes its own URL with commas already as `%2C`, so the link has `%252C`, the same as the existing quick-summary link. The spec now decodes it and compares.
- No existing test changed. `ari-signed-in.spec.ts` already asserts no "Sign in for Ari's full take" link when signed in, which also covers the invite.

**Verified (automated):**
- vitest: 1157 tests across 71 files, all pass
- `npx tsc --noEmit`: clean · `npm run lint`: clean · `npm run build`: passes
- Smoke local (port 3001, `E2E_CLERK_USER_EMAIL=` empty for that run; signed-in Ari checked on preview): 61 passed, 2 skipped. After the button-text fix, `ari-invite` and `smoke` specs: 5 passed.
- Screenshots (signed out): `docs/design/references/u5/compare-signed-out-390.png`, `compare-signed-out-1280.png`, `ari-invite-390.png`, `ari-invite-1280.png`
- Merged origin/main (#36 U28; prompt-log conflict, all entries kept, U5 last): vitest 1219 tests across 72 files; tsc and lint clean; build OK.
  - Smoke local (signed-in Ari skipped): 60 passed, 2 skipped, 1 failed: `keyboard-motion.spec.ts` "Tab through /sign-in" timed out after 60 s waiting for Clerk's sign-in page (U5 doesn't touch it; the same slow load as the C5 run). The two `/sign-in` tests rerun alone: 2/2 passed, twice.
- Smoke on preview (SMOKE_REQUIRE_ARI=1, +smoke-c, PR #45, after merging #36 U28): **2 failed**, every other spec passed (including both ari-invite specs). STOPPED; not rerun (Lance decides).
  - The Ari gate: `ari-signed-in.spec.ts` showed "Backup answer (Ari is unavailable right now)" after 16.7 s. U5 doesn't change Ari, and the spec's own check confirms the invite doesn't show when signed in. This head includes #36 (U28), which changed Ari's guard. The reason code is in the Vercel log (not visible here).
  - "share form keeps answers after an error" (6.0 s): the button was still "Sending…", the same slow server action Lance accepted as a flake on C5 (ticketed).
- After Lance's tweak and #44 (C-smoke) merged: merged origin/main (prompt-log conflict, all entries kept, U5 last). vitest 1227 tests across 73 files; tsc and lint clean; build OK. Smoke local (signed-in Ari skipped): 61 passed, 2 skipped.
  - Smoke on preview after the merge (SMOKE_REQUIRE_ARI=1, +smoke-c, PR #45, 2 workers): passed, 62 passed, 1 skipped, including both ari-invite specs and Ari's take (8.9 s)

**Verified (Lance):**

**Known limitations:**
- The invite appears once Clerk has loaded in the browser, so it shows a moment after the page.

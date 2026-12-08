# L2: "What's next" page at /whats-next (Mon Dec 7, 2026, W12)

**Prompt (Lance):** One calm, short page in the design system, on branch `l2-whats-next` from the latest origin/main.
- **"Live today":** compare programs, Path Builder, Ask Ari, navigator approval, and Reroute inside Claude (read-only). Check that each is really live.
- **"Coming next":** up to three items, each tagged "Coming soon", one plain sentence each.
- **An honest line:** today's programs are sample data.
- **One button:** "Explore programs".
- **Never:** dates, promises, or invented partners or numbers.
- **Links:** linked from About and the footer, not the main sidebar.
- **Tests first.** Don't touch Ari, Compare, `mcp/`, icons or the database. No new packages.

**Docs check:**
- "Reroute Inside", "Flyer Drop" and "route sharing" were only names in `docs/scope.md`'s "Later (not now)" list. No doc defined them.
- I asked. Lance gave the three items, their order and his sentences.
- `docs/scope.md` now has their meanings. No partner is named.

**Live check (Dec 7):**
- **Compare, Path Builder and Ask Ari:** passed the production smoke after #50 and #51 (Ari's take in 14.8 s).
- **Navigator approval:** `/navigator`. Reports count only when approved (`programOutcomes`, `loadComparison`, `mcp/queries`).
- **Reroute in Claude:** `https://reroutenav.com/api/mcp` answered `tools/list` with three tools, each marked `readOnlyHint: true`. There are no writes under `mcp/` or `src/app/api/mcp`.

**What was built:**
- `src/app/whats-next/page.tsx` and `src/components/WhatsNextView.tsx`:
  - the Sample data label, then an h1, then "Live today" (5 cards) and "Coming next" (3 cards, each with a "Coming soon" word tag)
  - the honest line, then one "Explore programs" button to `/programs`
  - static, using the existing `Card`, `PageShell` and button styles
  - the page-enter motion is a fade only under Reduce Motion
- `src/components/AboutView.tsx`: a quiet "What's next →" link beside "Meet the creator →".
- `src/app/page.tsx`: "What's next" in the landing footer. It isn't added to the sidebar or the bottom nav.
- Not touched: Ari, Compare, `mcp/`, icons, the database, packages.

**Tests (red, then green):**
- `src/lib/__tests__/whatsNextView.test.ts` (7):
  - exact copy and order for both lists
  - three "Coming soon" tags
  - the honest line
  - one link, to `/programs`, and no `<button>`
  - no digits, dates, partner names or promise words ("will", "guarantee", "promise")
  - About links to `/whats-next`
- `e2e/whats-next.spec.ts` (8):
  - the footer and About links, and the page isn't in the Main nav
  - 360, 1280 and 125% zoom (1024×640): sections, tags, the honest line, the button at least 44 px tall, no sideways scroll, nothing clipped
  - the button goes to `/programs`
  - Tab reaches the button with a solid 3 px focus ring
  - Reduce Motion: no sliding animation
- Red result: the unit file failed (no component) and all 8 e2e tests failed against production.
  - One e2e test first passed falsely: the 404 page has its own "Explore programs" link. It now checks the h1 first.
- No older test changed.

**Checks:**
- tsc and lint clean, build OK (`/whats-next` is static), Vitest 1,392 passed.
- Playwright on the local production build: 95 passed, 1 skipped, 1 failed.
  - The failure is `ari-signed-in`: the smoke test account is over today's Ask Ari daily limit ("smoke user over today's limit"). That's in the shared database, which I don't touch. It isn't related to this change.
- One run showed a hydration double-render flake in the new 1280 test. The button lookup now uses only the visible copy. Since then: the new spec 8/8 three times alone, and the full suite clean twice apart from the Ari limit.

**Fresh reviewer:** no HIGH flags. Every Live today claim was checked against the code and is true.
- Fixed:
  - the Live today sentences are now pinned in the unit test
  - an always-true Reduce Motion check was removed
  - the cards use the shared `Card` (soft shadow), headings are 20 px on desktop, and the tag uses a hairline border (not the control edge)
- Left for Lance:
  - MEDIUM: the landing footer links (the two existing ones and the new one) are about 18 px tall, under the 44 px tap target. This is the landing page footer's existing style.
  - LOW: "Add Reroute to Claude" doesn't say how. The brief said "Reroute inside Claude"; the page says "Reroute in Claude".

**Screenshots:** `docs/design/references/l2/` (360, 1024, 1280).

**Preview smoke** (SMOKE_REQUIRE_ARI=1, PR #55, 6bfb68b): **96 passed, 1 skipped, 0 failed** (1.5 min). The skip is navigator CRUD. The signed-in Ari test passed on the preview, so the local daily-limit failure was specific to the local run. Not merged: waiting for Lance.

**Follow-up (Lance approved the page copy, Dec 7): landing footer tap areas.**
- Test first: a new e2e test in `whats-next.spec.ts` checks every landing footer link at 360 and 1280.
  - What it checks: each link has a 44 px tall tap area, keeps 14 px text, and doesn't overlap another link; the page doesn't scroll sideways.
  - Red result: "About Reroute" was too short at both widths.
- Fix in `src/app/page.tsx`: all three footer links have `inline-flex min-h-11 items-center align-middle`. The text, color and underline are unchanged. Screenshot: `references/l2/footer-360.png`.
- Checks: tsc and lint clean, build OK, Vitest 1,392 passed.
- Local Playwright: 97 passed, 1 skipped, 1 failed. The failure is the local Ari daily limit, the same as before; it passed on the preview.

**Ship attempt (Dec 7), stopped.**
- Tag `demo-safe-2026-12-07f` appeared on origin at 458fa1f (merge of #57, U34). I merged origin/main into `l2-whats-next` with no conflicts.
- Checks on the merged code: tsc and lint clean, build OK, Vitest 1,422 passed.
- Local Playwright (production build): **96 passed, 1 skipped, 2 failed**. Per Lance's rule, I didn't rerun and stopped before pushing.
  - `e2e/ari-signed-in.spec.ts:13`: "smoke user over today's limit", the same local daily-limit failure as before. It passed on the PR #55 preview.
  - `e2e/routes.spec.ts:70`: `TypeError: Cannot read properties of null (reading 'x')` at line 77 (`tab.boundingBox()` returned null). This is an older test this PR doesn't touch.
    - It looks like the hydration double-copy flake: one copy of each tab is hidden, so it has no box.
    - Lane C's test; no change made here.
- Not done: push, preview smoke, merge of #55, production smoke, tag `g`.

**Test change (Lance approved, Dec 7):** `e2e/routes.spec.ts:70`, "no sideways page scroll on a phone, and all three tabs are fully visible".
- The change: it now waits for exactly 3 visible tabs before measuring, and measures only those. Every check it had is kept: no sideways page scroll, and each tab's left edge ≥ 0 and right edge ≤ 390.
- Reason: while the shell hydrates, the page can briefly hold a hidden second copy. Its tabs have no box, so `boundingBox()` returned null (`TypeError ... reading 'x'`).
- Result: the spec ran 5 times on the local production build (`--repeat-each 5`), 15 of 15 passed.
- Lance accepted the local Ari daily-limit failure; the preview smoke is the Ari gate.

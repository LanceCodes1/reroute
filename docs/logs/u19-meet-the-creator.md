# U19: Meet the creator (Sun Dec 6, 2026, W12)

**Prompt:** A "Meet the creator" page at `/about/creator`, with a quiet "Meet the creator →" link at the bottom of About.
- Design system; one calm column.
- Links and photo in one config (`src/lib/creator.ts`).
- Hide any button whose URL is empty.
- "LG" placeholder circle when there's no photo; alt "Lance Gonzalez" on a real photo.
- External links open in a new tab with `rel="noopener noreferrer"`.
- Lance's copy exactly. Tests first. Screenshots at 390 and 1280. Full local suite, then the preview smoke with SMOKE_REQUIRE_ARI=1. Stop before merge.

**What was built:**
- `src/lib/creator.ts`: `CREATOR_LINKS = { portfolio: "", linkedin: "" }`, `CREATOR_PHOTO = ""`, and `creatorButtons(links)`. A button shows only for a set link that is a real `http(s)` URL. Spaces count as empty, URLs are trimmed, and a typo or `javascript:` link is hidden.
- `src/components/CreatorView.tsx`, Lance's copy word for word:
  - "← Back to About" first.
  - h1 "Meet the creator", then the LG circle (or the photo, via `next/image`), the name and the title line.
  - Outline buttons, 52 px, only for set links.
  - The intro, then h2 sections "The road home", "Since coming home" (a list of the nine items and the closing line) and "What's next".
  - It uses the About page's heading and body styles.
- `src/app/about/creator/page.tsx`: the reading-width `PageShell`, static (○).
- `AboutView.tsx`: a quiet muted text link, "Meet the creator →", under a hairline after the last section, 44 px tall.
- Also on this branch: Lance's add-on, cherry-picking `b-next`'s U5 production-smoke log commit (217ad88) as **6081e1f**. Its two lines land in the U5 entry of `docs/prompt-log.md`.

**Tests (red, then green):**
- `creator.test.ts` (5): config shape and empty values, no buttons when both are empty, only set ones in order, spaces and trimming, http(s) only. 5 red, then green.
- `creatorView.test.ts` (8): one h1 and the three h2s in order, the copy word for word, the nine list items in order, LG with no image, a photo with alt and no LG, no buttons for empty links, new-tab buttons for set links, the back link. 7 red (the "no buttons" check passed against the empty stub), then green.
- `aboutView.test.ts`: one test added for the new link at the end of About. Nothing above it changed. Red, then green; my first version assumed `href` comes before `class` in the tag and was fixed while still red.
- New `e2e/creator.spec.ts` (3), visible-only selectors:
  - About link → `/about/creator`, with the h1, the three h2s and "LG".
  - No Portfolio or LinkedIn link with empty config.
  - Tab reaches "Back to About" (and any buttons) with a solid 3 px outline.
  - All 3 red against production (no such page), then green locally.
- "All 4 section headings" is read as the page heading plus the three section headings; the copy has no fourth section.

**Verified (automated):**
- vitest: 1266 tests across 76 files, all pass
- `npx tsc --noEmit`: clean · `npm run lint`: clean · `npm run build`: passes, `/about/creator` static (○)
- `/about/creator` width: 390 at 390 px, 1280 at 1280 px
- Smoke local (port 3001, `E2E_CLERK_USER_EMAIL=` empty for that run; signed-in Ari checked on preview): 63 passed, 2 skipped, 1 failed. `navigator.spec.ts` "signed-out /navigator shows the sign-in prompt" hit a strict-mode duplicate (Next's hidden page copy; that older spec's text match isn't visible-only). It passed 3/3 alone. Not changed here; a selector change needs Lance's OK.
- Screenshots: `docs/design/references/u19/creator-390.png`, `creator-1280.png`, `about-link-390.png`, `about-link-1280.png`
- Smoke on preview (SMOKE_REQUIRE_ARI=1, +smoke-c, PR #47, 2 workers): 63 passed, 1 skipped, **2 failed**. The 3 creator specs and Ari's take (14.2 s) passed. The 2 failures are in L3's `states.spec.ts` ("compare with no programs…", "compare with bad ids and one real program…"): strict-mode duplicates from Next's hidden page copy (those older specs' text matches aren't visible-only); U19 doesn't touch Compare. `states.spec.ts` rerun alone against the same preview: 6/6 passed, twice. Not changed here (a selector change needs Lance's OK). Lance decides.
- Lance accepted the preview's `states.spec.ts` hidden-copy failures and said "ship it".
- Smoke on production (SMOKE_REQUIRE_ARI=1, +smoke-c, https://reroutenav.com, 2 workers), merge 9fd52b2 (PR #47): passed, 65 passed, 1 skipped, including the 3 creator specs and Ari's take (15.1 s). No Ari or Clerk flakes.

**Verified (Lance):**
- Dec 7: "ship it"

**Known limitations:**
- No "Sample data, not real opportunities." label on this page. `scope.md` asks for it on every screen, but this page is about a real person, so the label could read as if the bio weren't real. Lance's call.
- The LG circle is decorative (`aria-hidden`) because the name is right beside it.
- On phones, "More" is the highlighted bottom-nav item on this page (it counts as part of About).
- Older specs whose text matches aren't visible-only (`navigator.spec.ts`, `states.spec.ts`) flake on Next's hidden page copy; worth a visible-only pass post-Demo-Day.

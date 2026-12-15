# b-flyer-fill: Send a flyer, after Ari fills the form (Lane B, Dec 15, 2026)

Lance's review of /flyer-drop. Only the participant page turns this on (`fillCue` on `FlyerDrop`, `markFilled` on `ProgramForm`). The navigator's "Add from a flyer", the review and approve flow, demoProps and the Copilot files are untouched.

1. **Scroll.** Once the draft is in the form, Program name's field block scrolls to the top of the screen (`scroll-mt-4`), as a smooth glide. Under Reduce Motion it jumps (`behavior: "instant"`). Focus is never moved into a field. In the app layout the header scrolls away with the page, so "near the top" means the top of the screen.
2. **The line.** "Ari filled these from the flyer. Check them before you send." sits above the form. It is a `role="status"`, `aria-live="polite"` region that is always present and empty until a draft arrives (`empty:hidden`). On this page the old screen-reader-only "The form below is filled in…" sentence is dropped, so the news isn't announced twice.
3. **Filled vs empty.**
   - A field Ari filled gets `data-ari-filled`. It is styled with `FILLED_FIELD`: a darker border (`--foreground`), `shadow-sm`, a faint tint (new token `--filled`: light `#FFFCF5`, dark `#26343F`) and medium-weight text.
   - Menus count as empty on their "nothing picked" choice (Not specified, Unknown).
   - Typing or clearing updates the mark (`onInput` on the form).
   - Empty fields keep `--input`, which is unchanged: light 5.2:1 on the page, dark 4.6:1 on the card.
   - I used my own attribute name because Base UI's Input already sets its own `data-filled`.
- **Tests first:**
  - `src/lib/__tests__/flyerFill.test.ts` (25 tests): the line's words and region, glide vs jump, no `.focus(`, the filled rules, the class string, the empty border token unchanged, and AA for the tint, text, filled border and empty border in light and dark. It was red first because the module was missing; after the token was added, 2 tests were still red until the wiring.
  - `e2e/flyer-fill.spec.ts` (6 tests), at 390 and 1280 in light and dark: the line, Program name near the top, focus staying put, filled vs empty looks, edits updating them, and AA on the form. At 1280 light, the glide takes 3 or more steps with motion allowed, and is one jump under Reduce Motion.
  - Two fixes to my own new spec while getting it green: computed styles are now polled, because a style change lands on the next frame; and the contrast helper's `.fails` list is used. No existing test changed.
- **Checks:**
  - tsc and lint are clean. Unit tests: 198 files, 2,679 passed, 2 skipped. The build is clean.
  - Local run on port 3005 under the lock (with a trap): flyer-fill, flyer-participants, flyer-drop, flyer-sample-tray, navigator and select-style gave 46 passed and 20 skipped (opt-in).
  - An earlier local run had one select-style failure, a box-shadow read mid-transition. It passed on the rerun.
- **Screenshots** in `docs/review/flyer-fill/`, at 390 and 1280, light and dark, right after the draft fills. `before-*` is production; `after-*` is the local build. They were taken with a temporary spec that wasn't committed.

# U50 the app matches the landing, plus a dark/light switch (Tue Dec 8)

**Task (Lance):** the app's top bar and sidebar in the landing's midnight colors (both modes, amber for the selected page); clickable cards rise with the amber glow; subtle amber and teal glows behind page titles; one sun/moon switch (light by default, remembered in this browser, no flash, blocked storage = light, static pages stay static); the existing `.dark` colors; the landing stays dark; AA in both modes.
- Branch `c-u50-theme` from `origin/a-u45-previews` (`4d2b007`). The PR targets `a-u45-previews`. No other lane's branch was pushed.
- No new packages, no database changes. Compare and /ari: colors only.

**How it works (follows the plan in `docs/logs/u43-frame.md` on a-u43-frame):**
- `src/lib/theme.ts`:
  - `readTheme` / `writeTheme` use localStorage `reroute.theme`. Missing, unknown or blocked storage means light.
  - `applyTheme` puts the `dark` class and `data-theme` on `<html>`.
  - `THEME_SCRIPT` is a tiny inline script in the root layout's `<head>`. It adds `dark` before the first paint, so there's no flash. `<html suppressHydrationWarning>` allows it.
  - No cookie, so static pages stay static: `/routes`, `/whats-next` and `/about` are still ○ in the build.
- The class on `<html>` makes the existing `.dark` tokens (`globals.css`) apply to every page, including forms, admin, errors and the chart. `html.dark { color-scheme: dark }` handles native controls and scrollbars.
- The landing page keeps its own `.dark` wrapper, so it stays dark in light mode.
- **The switch (`ThemeToggle`):**
  - One 44 px sun/moon button in the top bar, beside Sign in, on every size (it fits at 390, so it didn't need to move to More).
  - Its name says what it does: "Dark mode" in light mode, "Light mode" in dark.
  - The class on `<html>` is the source of truth, so the switch works for the visit even when storage is blocked.
- **Frame:**
  - The top bar, sidebar, phone bottom nav and More sheet carry a scoped `dark` class, so they're midnight in both modes. Their text uses the midnight foreground.
  - The selected page keeps its amber cushion.
  - The Sample data label is unchanged: bold, centered, plain text.
  - The phone nav's hard-coded shadow color is now the `--shadow-card` token.
- **Lift:** `.lift-within` (globals.css), for a card that holds a link.
  - It rises 2 px with `--shadow-lift` (amber glow) on hover and while it holds keyboard focus.
  - Phones get a gentle press (98–99%). Under Reduce Motion only the glow shows.
  - Used on every program card, the same for all (`SelectableCard`, which had its own lift).
  - Also on the What's next cards that link to a preview. Their link now covers the card, so the whole card is clickable; the other cards never move.
  - Routes' strip cards and Build my stack's buttons already used `.lift`. Build my stack has no clickable cards on this branch.
- **Title glows:** `.title-glow` puts a soft amber and teal radial glow (14% and 10%) behind the h1 on Programs, Build my stack, Routes and What's next.
  - Never on Compare, /ari or a program's page, so no program is singled out. Chart areas stay plain.
  - It stays inside the title's width on the right, so there's no sideways scroll.
- **Sign-in:** `ThemedSignIn` picks Clerk's appearance by mode. `SIGN_IN_COLORS_DARK` uses the .dark tokens: Deep Slate box, Canvas text, Signal Amber links and focus, and an #8D9AA4 edge. Clerk's own footer ("Secured by Clerk") stays.
- **Chart:** each program keeps its own color. The existing `--path-1..3` dark values are the same Okabe-Ito hues, lighter.

**AA:**
- Every token pair is already checked in both modes (`designTokens.test.ts`).
- New:
  - The dark sign-in palette: text 4.5+, edges 3+.
  - Titles over the strongest glow in both modes: Burnt Amber on light, Signal Amber on dark, 4.5+.
  - Every sidebar or bottom-nav item's own text color against its bar, checked in the browser in both modes at 390, 1024 and 1280.

**Tests:**
- **New:**
  - `theme.test.ts` (16): read and write, blocked storage, the no-flash script against a fake document, the layout's `<head>` and no cookie, the frame classes, the switch in the top bar, the lift CSS, the subtle glow, the dark sign-in AA, the glow AA.
  - `e2e/theme.spec.ts` (15):
    - Opens light; the switch is 44 px with the right names; the choice survives a reload.
    - No flash: the class is on `<html>` before the body's first paint.
    - Blocked storage gives light, and the switch still works.
    - The landing page stays dark.
    - At 390, 1024 and 1280 in both modes: a midnight top bar and sidebar, readable items, an amber current page, the bold label not a button, and 10 pages (including Compare, /ari, admin, sign-in and the 404) in the right mode with no sideways scroll.
    - Dark page and card colors; the chart's three colors.
    - Sign-in in dark keeps "Secured by".
    - In both modes a program card lifts with the amber glow on hover and keyboard focus, and the title doesn't move. Under Reduce Motion: glow, no movement.
  - Red first: the unit tests had no module yet. The sidebar-contrast check went red on the first build, which caught invisible sidebar items in light mode; then green after the fix.
- **Changed with Lance's approval** (each reason is also a comment at the change):
  - `appFrame.test.ts:55` and `e2e/u43-frame.spec.ts:36`: "the top bar has no button" became "the only button in the top bar is the Dark/Light mode switch; nothing dismisses the label". Lance chose "Narrow to dismiss buttons" in chat.
  - No other existing test changed.
- **Results:**
  - vitest 1730 passing · tsc · lint · build clean.
  - Full local e2e: 194 passed, 1 skipped. One failure was the accepted local Ari daily limit; others were load flakes (`u36-stack-detail:47`, which passed 3/3 alone).
  - After the fixes: the theme, frame, bottom-nav, keyboard-motion, program-card, whats-next, sign-in and u36 specs all passed.

**Screenshots (outside the repo):** `/Users/lancegonzalez/Projects/reroute-u50-screenshots/` has light and dark versions of Programs, Compare, Build my stack, Routes and Ask Ari at 390, 1024 and 1280 (30 files).

**Reviewer (fresh, task text verbatim):** no high.
- **Fixed:**
  - Medium: on hover or keyboard focus, a selected program card lost its selected ring (the lift's shadow replaced the ring's). The glow is now added to the card's own ring shadow. New e2e: a selected card keeps its 2 px ring and gets the amber glow (red, then green).
  - Medium: the log and PROGRESS line are now committed.
  - Low: the Reduce Motion glow is limited to devices that hover, so there's no sticky glow after a tap on phones.
  - Low: the phone nav's upward shadow is back (it had become a downward card shadow).
- **Noted, not changed:**
  - In dark mode the switch reads "Dark mode" with a moon for a moment during hydration, then flips; page colors never flash. Sign-in may show light for a moment the same way.
  - Tabs don't sync the mode live.
  - Signed in, the top bar also has "Sign out" (that was already so under the old check).
  - What's next preview cards are now clickable as a whole, so their body text can't be selected.
- After the fixes: vitest 1730 · tsc · lint · build clean. The theme, frame, bottom-nav, program-card, whats-next, keyboard-motion and programs-layout specs: 63 passed.

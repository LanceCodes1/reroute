# Hallmark audit (Fri Dec 11, 2026): read only

Against `docs/design/DESIGN-SYSTEM.md`. Live site https://reroutenav.com at `92e5cdc` (tag `demo-safe-2026-12-10b`).
No code, tests or app branches changed. Docs branch `b-hallmark-audit`.

## Method
- 11 pages × 390 / 1280 px × light / dark = 44 full-page screenshots in `docs/design/hallmark-audit/`
  (`<page>-<width>-<theme>.jpg`). Pages: landing `/`, browse `/programs`, program `/programs/prog-cashout-crew`,
  compare (demo trio), ari `/ari?ids=<trio>`, stack, routes, flyer-drop (signed out), about, whats-next, creator.
- A script measured each page in the live DOM: h1 size, amber-filled actions, text under 12/14 px, touch targets under
  44 px, sideways scroll.
- Four independent reviewers (one per size × theme) judged the screenshots. I checked every HIGH item and the disputed
  ones against the live DOM or the screenshots. Claims I could not confirm are listed at the end.
- Capture limit: full-page shots of app pages draw fixed parts (the phone bottom nav, the desktop sidebar) partway down
  the image. That is how the screenshots were taken, not a layout bug.

Already good everywhere: no page scrolls sideways; no text under 12 px; dark-mode cards separate from the page; no Burnt
Amber on dark; the header's single sample-data label; Compare's shape + color markers and "X of Y" counts.

## HIGH

| # | Page | Size / theme | What's wrong | One-line fix | Screenshot |
|---|---|---|---|---|---|
| H1 | ari | all four | The selected "Not sure" answer chips are **filled amber** (measured `rgb(255,191,71)`). With "Sign in to ask Ari" that makes 4 amber fills in one card: selection uses the main-action color (spec §4: selected = 2 px edge outline + check). | Selected chip: card fill, 2 px edge outline (Midnight / Amber) + check; amber only on "Sign in to ask Ari". | `ari-1280-light.jpg`, `ari-390-dark.jpg` |
| H2 | browse, compare, ari, stack, flyer-drop, program | all four | Page headings jump size between pages. Measured h1: **30 px at both widths** on browse, compare, ari, stack and flyer-drop; program **24 / 28**. Routes, about, whats-next and creator are the spec's **28 / 36**. Visible when clicking through the sidebar on a projector. | One shared page-heading style at 28 / 36, used on every app page. | `browse-1280-light.jpg`, `program-390-light.jpg` |
| H3 | browse, compare, program, creator | all four | Touch targets under 44 px (measured): browse program-name links 24 px tall (18 at 390, 25 at 1280); compare chip name links 22 px; compare "X of Y" figure buttons 37 px; program "← All programs" 95×20; creator "← Back to About" 36 px. | Give each a 44 px hit area (`min-h-11 inline-flex items-center` or padding); the look can stay. | `browse-390-light.jpg`, `compare-390-light.jpg`, `program-390-light.jpg` |
| H4 | ari, landing | all four | **Ari doesn't look violet.** The /ari card has a cyan-blue edge and glow in both themes (checked in the screenshot), and the landing "Meet Ari" card's teal-violet mix reads cyan. Blue is path 1 (CashOut Crew) and teal-green is "the other option", so Ari borrows two other roles' colors. | Give Ari's card edge, glow and "AI explainer" label a clearly violet token; no cyan. | `ari-1280-dark.jpg`, `landing-1280-dark.jpg` |
| H5 | landing | all four | On the "Which one would you take?" cards, the pay "$22–$28/hr" sits in a **filled amber pill** (measured). It looks exactly like a main-action button. | Show pay as large dark (light: Midnight, dark: Canvas) tabular text with no fill, like the program page's pay card. | `landing-390-light.jpg`, `landing-1280-dark.jpg` |

## MEDIUM

| # | Page | Size / theme | What's wrong | One-line fix | Screenshot |
|---|---|---|---|---|---|
| M1 | landing | all four | 5 amber buttons on one scroll (Explore programs, Compare these two, Why we built Reroute, Ask Ari, Find a paid program). Landing may be expressive, but "Why we built Reroute" and "Ask Ari" (inside the Ari card) are side trips with main-action weight. | Keep amber on the 3 main steps; make the other two secondary (or violet for Ari). | `landing-1280-light.jpg` |
| M2 | routes, ari | all four | Three different selected states: the routes tab is an **amber fill**; the routes "All three side by side" card is a white/dark outline + "Showing" with **no check**; the Ari chips are an amber fill (H1). The spec has one pattern. | One selection pattern everywhere: 2 px edge outline + check + words. | `routes-1280-dark.jpg`, `routes-390-light.jpg` |
| M3 | routes | 390 both | The three route tabs wrap 2 + 1 ("Combined pathway" alone on row 2). | Full-width stacked tabs or a one-row segmented control. | `routes-390-light.jpg` |
| M4 | routes | all four | The "Short-term income" bars are teal-green, the path-3 / "other option" color; next to "No job" it can read as a judgment. | Neutral bars (as planned in U21: Midnight / Canvas at the edge contrast). | `routes-1280-light.jpg` |
| M5 | program | all four | "Pay", "Where it led", "Went through this program?" are **CSS all caps** (measured `text-transform: uppercase`). Spec: sentence case, no all-caps. Compare uses sentence case for the same labels. | Drop the uppercase; 14 px semibold sentence case. | `program-1280-light.jpg` |
| M6 | program | all four | No main action: "Add to compare" (the obvious next step) is an outline button with the same weight as "Share what happened". "Confirmed Nov 1, 2026" floats alone between cards. | Make "Add to compare" the one amber button; move "Confirmed" into the evidence block. | `program-390-dark.jpg` |
| M7 | ari, creator | all four | The only app pages with a **centered** h1 and intro; every other app page is left-aligned. | Left-align, using the shared heading from H2. | `ari-390-light.jpg`, `creator-390-dark.jpg` |
| M8 | browse, stack, routes, whats-next | 1280 both | A blurred amber/teal glow sits behind the h1 on these 4 pages only; on Midnight it reads like a rendering smudge. Two header styles in one app. | Remove it everywhere (fits "80% calm utility") or apply it everywhere. | `browse-1280-dark.jpg`, `stack-1280-dark.jpg` |
| M9 | about, creator, whats-next vs compare, routes | dark | h2s are amber on About, Creator and What's next but white on Compare and Routes. With amber step circles (About, Stack) amber turns into decoration. | h2 in foreground color everywhere; amber for actions, links and the active nav only. | `about-1280-dark.jpg`, `compare-1280-dark.jpg` |
| M10 | compare | dark | Path 2 orange (Overnight Resident Aide line, squares, "Heavy" tag) is close in hue to Signal Amber, so chart identity and the "Ask Ari about these" action blur. | Push dark `--path-2` toward a redder orange and recheck 3:1 and color-blind separation. | `compare-1280-dark.jpg` |
| M11 | compare | all four | Mixed styles in one page: section headings at ~26 px ("Path Builder"), ~18 px ("Ask another AI") and 16 px bold ("Where these counts come from"); two back links styled differently ("← All programs" amber, "← Change programs" foreground + underline). | All section heads in the h2 style; one back-link style. | `compare-1280-light.jpg` |
| M12 | compare | all four | A lot in one view: the title row has 3 buttons (Show me how, Ask Ari, Stack these), then chips, 3 dense boxes, the chart, sources, a fold, then "Ask another AI" with radios and two outside buttons that compete with "Ask Ari". | Fold "Ask another AI" behind a disclosure like "Program details"; move "Show me how" off the action row. | `compare-390-light.jpg` |
| M13 | stack | all four | Empty state: no main action ("Try an example" and "Clear" have equal weight), about half the screen blank, and the helper text, example line and both buttons squeezed onto one row. The selects use a muted fill with a faint edge, about 44 px tall (spec: 48, 3:1 edge). | "Try an example" amber until 2 are picked, on its own line; selects white / slate fill with `--edge`, 48 px. | `stack-1280-light.jpg`, `stack-1280-dark.jpg` |
| M14 | flyer-drop (signed out) | all four | Almost empty: h1, one line, a label-width "Sign in" that repeats the header's. Nothing says what Flyer Drop does. Looks unfinished on a projector. | Add Lance's line ("Paste a program flyer, and Reroute drafts a listing for a navigator to approve") and a full-width 56 / 52 px button. | `flyer-drop-1280-light.jpg` |
| M15 | whats-next | all four | The Flyer Drop card says "Snap a photo of a program flyer…" (`src/components/WhatsNextView.tsx:22`); scope.md changed it to "paste a program flyer" on Dec 8 (U45). **`whatsNextView.test.ts:49` asserts the old text, so the fix needs Lance's OK for a test change.** | Use the U45 wording and update that one test line with a logged reason. | `whats-next-390-light.jpg` |
| M16 | browse | all four | The pay figure changes size from card to card (big for "$1,500/month", about 18 px for "No cash — …" and milestone pay), and names are 16 px burnt amber rather than the 18 / 20 card heading. Sparse, tall cards make a 7,200 px scroll at 390. | Pay amount always at the pay-figure size with the unit on a 14 px line; names in the card-heading style; tighten the card spacing. | `browse-1280-light.jpg` |

## LOW

| # | Page | Size / theme | What's wrong | One-line fix | Screenshot |
|---|---|---|---|---|---|
| L1 | landing | all four | "Sample data, not real opportunities." shows twice in the first two screens (hero and above the cards; measured). Landing keeps its own labels, so this is allowed, just repetitive. | Keep the one above the cards. | `landing-1280-light.jpg` |
| L2 | landing | 1280 both | "How it works" zig-zag leaves large empty quarters; "No rankings. No pressure. You decide." sits tight under the "What Reroute isn't" cards. | Tighten the road spacing; add about 32 px above "No rankings". | `landing-1280-light.jpg` |
| L3 | browse, routes | all four | The h1 doesn't match the nav label: "Programs" vs "Browse", "Routes" vs "Sample routes"; the nav says "Send a flyer" and What's next says "Flyer Drop". | Pick one name for each. | `browse-1280-light.jpg` |
| L4 | creator | all four | "Portfolio" is a one-off fully round tan / amber-outline pill (no such style in §3), and the lead is about 18 px where other intros are 16. | Standard secondary button; 16 px lead. | `creator-1280-light.jpg` |
| L5 | about | 390 both | The opening sections are 10+ line text blocks. About's "How it works" has 3 steps; landing's has 4 with different names. | 2–3 sentence paragraphs; same steps in both places. | `about-390-light.jpg` |
| L6 | whats-next | 1280 both | The "Live today" cards stack one per row: a long scroll of short cards. | Two-column grid at desktop. | `whats-next-1280-light.jpg` |
| L7 | compare | 1280 dark | "Overnight Resident Aide (if hired)" wraps in Projected Year 1, so "$41,714" drops a line and stops lining up. | Put the amount on its own line on every row. | `compare-1280-dark.jpg` |
| L8 | compare | 390 both | The Where it led people icons are tiny at phone size; blue path 1 and teal-green path 3 are hard to tell apart where they cross. | Slightly larger icons; label each line at its end or dash path 3. | `compare-390-light.jpg` |
| L9 | browse, compare, ari, stack, routes | 390 both | The "Show me how" pill takes its own row above the h1, adding empty space on every page. | Put it inline with the h1 or under the intro. | `stack-390-dark.jpg` |
| L10 | all app pages | 1280 both | The sidebar's "Sidebar" collapse control sits mid-height, leaving a dead band under "Meet the creator". | Pin it to the bottom of the sidebar. | `ari-1280-light.jpg` |
| L11 | routes | 1280 light | The bar chart uses about 180 px of a 540 px column, and the card heading repeats the selected tab name. | Taller chart; drop the repeated heading. | `routes-1280-light.jpg` |

## Not confirmed / dropped
- "Routes has 12 px non-chart text": measured, these are the chart's own month and pin numbers ("1"–"11") drawn in
  HTML next to the bars. 12 px is allowed in charts. Not a finding.
- "Compare has no amber main button": my DOM count missed it (the fill is on an inner element). Compare has exactly one
  amber action, "Ask Ari about these". Not a finding.
- "Compare chart stops at month 9 at 390": unclear in the capture (the chart has a 780 px minimum width and scrolls
  inside its card). Worth one live phone check, not counted.

## Top 10 fixes, in the order I'd do them
1. **One page heading (H2, M7):** a shared 28 / 36, left-aligned h1 for every app page. One change fixes 7 pages.
2. **One selection pattern (H1, M2):** outline + check + words for the Ari chips, the routes tabs and the routes strip, so amber means only "do this".
3. **44 px hit areas (H3):** browse names, compare chips, the "X of Y" figures, both back links.
4. **Landing amber (H5, M1):** the pay pill becomes plain bold text; "Why we built Reroute" and the Ari card's "Ask Ari" become secondary.
5. **Ari is violet (H4):** a violet edge, glow and label on /ari and the landing Ari card; no cyan.
6. **Program page (M5, M6):** sentence-case labels, "Add to compare" as the one amber button, "Confirmed" inside the evidence block.
7. **Flyer Drop copy (M15, M14):** the U45 wording on What's next (with Lance's OK for the one test line) and the signed-out explainer on /flyer-drop.
8. **Build my stack empty state (M13):** "Try an example" amber, helper text on its own line, 48 px selects with the 3:1 edge.
9. **Headers and headings (M8, M9, M11):** remove the h1 glow (or use it everywhere), one h2 color and size, one back-link style.
10. **Routes (M3, M4):** tabs that fit one row at 390 and neutral bars.

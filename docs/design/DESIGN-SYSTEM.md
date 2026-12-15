# Reroute design system: "Wayfinding Minimalism" (Reroute 2.0)

Status: **proposed in Phase 0 (Dec 6, 2026). Nothing here is applied to the app yet.** Lance approves; Phase 1 applies it.

Who it is for: people in their first weeks home, often overwhelmed, often on a phone. Goal: clarity, dignity, confidence, agency. Reroute is about where someone is going, not where they have been.

Balance: **80% calm utility, 15% tactile, 5% cinematic.** The landing page may be expressive. The app prioritizes clarity. Original identity only: no copied logos, assets or screens. No incarceration imagery (bars, handcuffs, broken chains).

Never communicate meaning by color alone. Every status, outcome, selection and error also has words, an icon or a shape.

---

## 1. Color

### 1.1 Palette (validated with a contrast script, WCAG 2.x, no dependencies)

| Name | Hex | Role |
|---|---|---|
| Midnight Asphalt | `#101820` | Dark background. Primary text on light. Label on amber. |
| Deep Slate | `#202D38` | Dark elevated surfaces. |
| Warm Canvas | `#F6F5F0` | Light app background. Light text on dark. |
| Cloud White | `#FFFFFF` | Light surfaces (cards, inputs). |
| Signal Amber | `#FFBF47` | Primary action fill. Route highlights. **Dark text only, never white.** In dark mode also links and the focus ring. |
| Burnt Amber | `#995000` | Light-mode links and accents (text). Never used on dark. Never as text on an amber fill (3.65:1). |
| Route Teal | `#00796F` | Outcome indicators and secondary routes. White label on a teal fill (5.30:1). |
| Balanced Slate | ~~`#687580`~~ → **`#5F6B76`** (light) / **`#8D9AA4`** (dark) | Supporting text and control edges. **Adjusted:** the original is 4.33:1 on Warm Canvas, under 4.5. |

Two derived values the brief did not name (needed so dark mode passes):

| Name | Hex | Why |
|---|---|---|
| Teal Light | `#1FB5A7` | Route Teal as text on dark. `#00796F` is only 3.38:1 on Midnight and 2.65:1 on Deep Slate. |
| Teal Fill (dark) | `#00A496` | Teal as a fill on dark, with a **Midnight** label (5.75:1). White on it is only 3.11:1. |

Error (the brief has no red; this is a gap): light error text **`#B3261E`** (5.99:1 on Canvas), dark error text **`#FF8A80`** (7.84:1 on Midnight). The current light destructive token (~`#EF4444`) is only 3.45–3.76:1, so error text is under AA today. Errors always come with an icon and words.

Path Builder chart colors (`--path-1..3`, Okabe-Ito family) pass 3:1 against the light and dark surfaces. Paths 1 and 2 are unchanged since Phase 0; path 3 changed in Round 3 (below).

**Round 3 (Lance, Dec 9): color roles.** Amber = main action, teal-green = the other option, violet = Ari's look only. `--path-3` changed from pink to teal-green: `#00796F` light (Route Teal), `#2EC4A0` dark (6.37:1 on the card). New tokens: `--alt` `#2EC4A0` (solid "other option" fill, both modes, Midnight label 8.11:1), `--alt-foreground` `#101820`, `--alt-text` `#00796F` / `#2EC4A0` (text and outline). Color-blind check and numbers: `docs/logs/r3-polish.md`.

### 1.2 Contrast results (52 pairs checked; the script is run from `/tmp`, not committed)

Pass = meets the need. Need: 4.5:1 text, 3:1 large text and control edges and graphics.

**Light**

| Pair | Ratio | Need | Result |
|---|---|---|---|
| Midnight on Canvas / White | 16.39 / 17.89 | 4.5 | pass |
| Balanced Slate `#687580` on Canvas | 4.33 | 4.5 | **FAIL → `#5F6B76`: 5.00 / 5.45** |
| Balanced Slate `#687580` on White | 4.72 | 4.5 | pass (but one token is used on both) |
| Burnt Amber on Canvas / White | 5.49 / 6.00 | 4.5 | pass |
| Route Teal on Canvas / White | 4.85 / 5.30 | 4.5 | pass |
| Midnight label on Signal Amber | 10.90 | 4.5 | pass |
| White label on Route Teal / Burnt fill | 5.30 / 6.00 | 4.5 | pass |
| Burnt Amber text on Signal Amber | 3.65 | 4.5 | **FAIL → rule: never** (use Midnight) |
| Signal Amber fill vs Canvas / White | 1.50 / 1.64 | 3 | see note |
| Midnight focus ring on Canvas / White / amber button | 16.39 / 17.89 / 10.90 | 3 | pass |

Note on the amber edge: the button is identified by its dark label (10.90:1) and its bottom shadow, so the fill does not need 3:1 on its own. Selected cards and inputs, which have no label, use a 3:1 outline (Section 4).

**Dark**

| Pair | Ratio | Need | Result |
|---|---|---|---|
| Canvas on Midnight / Deep Slate | 16.39 / 12.88 | 4.5 | pass |
| Signal Amber text on Midnight / Slate | 10.90 / 8.57 | 4.5 | pass |
| Midnight label on Signal Amber | 10.90 | 4.5 | pass |
| Balanced Slate `#687580` on Midnight / Slate | 3.79 / 2.98 | 4.5 | **FAIL → `#8D9AA4`: 6.21 / 4.88** |
| Route Teal `#00796F` text on Midnight / Slate | 3.38 / 2.65 | 4.5 | **FAIL → `#1FB5A7`: 7.01 / 5.51** |
| Midnight label on `#00796F` teal fill | 3.38 | 4.5 | **FAIL → fill `#00A496`: 5.75** |
| Burnt Amber text on dark | 2.98 / 2.34 | 4.5 | **FAIL → rule: never on dark** (use Amber) |
| Control edge `#687580` on Slate | 2.98 | 3 | **FAIL → `#8D9AA4`: 4.88** |
| Deep Slate card vs Midnight page | 1.27 | 3 | decorative; cards use a hairline plus elevation. Selectable cards and inputs use the 3:1 edge. |
| Signal Amber focus ring on Midnight / Slate | 10.90 / 8.57 | 3 | pass |

**Existing finding (not new):** the current light focus ring is the burnt color at 50% opacity, about **2.0:1** against the page (dark mode ~3.4:1). It is used in 18 places (`focus-visible:ring-3 focus-visible:ring-ring/50`). The proposed solid 3px ring fixes it everywhere (Section 5).

### 1.3 Semantic tokens

Phase 1 keeps today's token **names** (shadcn names, used across 40+ files) and changes their **values**, so no page breaks. New names are added only where the brief needs a second color the old names cannot express.

| Token | Light | Dark | Notes |
|---|---|---|---|
| `--background` | `#F6F5F0` | `#101820` | Today ≈ `#F7F5F0` / `#0F1419`: a tiny shift. |
| `--foreground` | `#101820` | `#F6F5F0` | Today `#1A1A1A` / near-white. |
| `--card`, `--popover` | `#FFFFFF` | `#202D38` | |
| `--primary` | `#995000` | `#FFBF47` | **Stays the accent-text color** (headings, links, `text-primary` is used 38 times). Today `#B45309` / `#F5B83D`. |
| `--primary-foreground` | `#FFFFFF` | `#101820` | |
| **`--action` (new)** | `#FFBF47` | `#FFBF47` | Fill of the primary button and "current" nav pill. |
| **`--action-foreground` (new)** | `#101820` | `#101820` | Always dark. |
| `--secondary` | `#00796F` | `#00A496` | Teal fills. |
| `--secondary-foreground` | `#FFFFFF` | `#101820` | |
| **`--teal-text` (new)** | `#00796F` | `#1FB5A7` | Outcome text. |
| `--muted` | `#EFEDE6` | `#202D38` | Quiet fills. Checked: supporting text on it is 4.65:1 (light) and 4.88:1 (dark). |
| `--muted-foreground` | `#5F6B76` | `#8D9AA4` | Supporting text. |
| `--border` | `#D9D7CF` | `#34434F` | Hairlines, **decorative only** (1.3–1.8:1). |
| **`--edge` (new)** | `#5F6B76` | `#8D9AA4` | Inputs, selectable cards, check boxes: 3:1. |
| `--input` | = `--edge` | = `--edge` | |
| `--ring` / **`--focus` (new)** | `#101820` | `#FFBF47` | Solid, not translucent. **`--focus` is teal since Dec 14 (Lance): `#00796F` / `#2EC4A0`, see Section 5.** |
| **`--selected` / `--selected-fill` (new, Dec 14)** | `#00796F` / `#E6F2F0` | `#2EC4A0` / `#163330` | Selected ring and fill, see Section 4. |
| `--destructive` | `#B3261E` | `#FF8A80` | Text and icons. |
| `--chart-*`, `--path-*` | unchanged (`--path-3` teal-green since Round 3) | unchanged (`--path-3` teal-green since Round 3) | |

---

## 2. Type

Fonts (Lance, Dec 6): **Manrope** for headings and display, **Atkinson Hyperlegible Next** for body, controls and numbers. Two fonts, both through `next/font/google`. They replace Space Grotesk and Atkinson Hyperlegible Mono (nothing used the mono font). Atkinson Hyperlegible Next has tabular numerals (`tnum`, checked in the font file), so money lines up. Not Inter.

**Font exception (Lance, Dec 9): Poppins Bold for the logo wordmark only.** Loaded with `next/font/google` (weight 700, `--font-poppins-wordmark`, utility `font-wordmark`) and used only inside `Lockup` ("e" + "route"). Never for headings, body or buttons. The lockup is the kit's R mark (height 0.7em, Poppins' cap height) plus the wordmark: on midnight, cream mark and "e" with amber "route"; on cream/white, navy mark and "e" with deep gold #C47A00 "route". The top bar and sidebar are midnight in both themes, so today only the on-dark version shows. Brand files: `public/brand/`; notes: `docs/design/brand/README.md`. Hover and keyboard focus add a soft amber glow and a 1 px lift (glow only under Reduce Motion), CSS block at the end of `globals.css`.

Money, pay figures and counts use **tabular numerals** (the `.num` utility) (`font-variant-numeric: tabular-nums`, a `.num` utility). Body line height about 1.5. Headings 1.15 to 1.25.

| Style | Mobile / desktop (px) | Line height | Face and weight |
|---|---|---|---|
| Hero | 36 / 60 | 1.15 | Manrope 800 |
| Page heading (h1) | 28 / 36 | 1.2 | Manrope 700 |
| Section heading (h2) | 22 / 26 | 1.25 | Manrope 700 |
| Pay figure | 28 / 32 | 1.2 | Atkinson 700, tabular |
| Card heading | 18 / 20 | 1.25 | Manrope 700 |
| Body | 16 | 1.5 | Atkinson 400 |
| Button | 16 | 1 | Atkinson 600 |
| Supporting | 14 | 1.45 | Atkinson 400 |
| Chart labels | 12 to 14 (Path Builder: up to 16, see below) | 1.3 | Atkinson 500, tabular |

**Exception (Lance, Dec 7, U32):** the Path Builder chart may show labels above 14 px on wide screens, up to 16 px, so its minimum width can stay at 780 px and path names stay in view at 110% and 125% projector zoom. Measured: axis numbers and path names are 13.1 px at 390 and 15.8 px at 1280; other chart labels are 12.2 to 14.7 px. The chart is capped at 950 px wide, so labels stay at 16 px or less.

Rules: never below 12 px, and 12 only in charts (today two places use `text-[10px]`, in the sample routes bars and the stack builder; they move to 12 in the lane that owns them). No all-caps body text. Sentence case everywhere. Plain words: no tech terms on screen.

---

## 3. Buttons

- Sizes: **52 px** standard, **56 px** primary on mobile. Radius **16 px**. Icon buttons 48 × 48. Every touch target at least 44 × 44, prefer 48.
- **Primary:** Signal Amber fill, Midnight label, gentle bottom shadow (`0 2px 0` of Midnight at about 18% over a soft 8 px blur).
- **Secondary:** neutral surface (Cloud White / Deep Slate), 3:1 edge, Midnight / Canvas label.
- **Ghost / link:** no fill. Link color is Burnt Amber on light and Signal Amber on dark, underlined.
- **Destructive:** error-colored label and icon, always a two-step confirm (already built for Retire and Un-retire).
- **Hover:** lifts about 2 px. **Press:** back to rest, shadow compresses, scale 98%. Both 100 to 160 ms, transform and shadow only.
- **Focus:** a visible solid 3 px outline (teal since Dec 14: `#00796F` on light, `#2EC4A0` on dark; was Midnight / Signal Amber) with a 2 px offset. Never remove it, never make it translucent.
- **Disabled:** flat, no lift, no motion, and a visible reason next to it ("Pick 2 programs first"). Not conveyed by opacity alone.
- Pending (form submitted): the label changes ("Retiring…") and the button stays the same size.

## 4. Cards, selection, forms

- **Card:** radius **20 px**, generous padding (20 px mobile, 24 px desktop), hairline border plus a soft shadow. Hierarchy: name, pay, location, outcomes.
- **Pay is the strongest figure** on a program card (28/32, tabular). Keep pay units, conditions, and cash vs non-cash. Outcomes are real counts ("X of Y"), never percentages.
  - Exception (Lance, Dec 10): the Compare "Where it led" figure may show "about N%" on hover, tap or focus only. It is never on screen by default and never goes to Ari. The tip uses the existing popover colors.
- **Selected (Lance, Dec 14; was a Midnight / Amber outline):** one shared look wherever something is picked (cards, chips, tabs): a 2 px teal-green ring (`--selected`: `#00796F` light, `#2EC4A0` dark) **plus a light teal fill** (`--selected-fill`: `#E6F2F0` light, `#163330` dark, solid so muted text stays AA: 4.76:1 / 4.70:1) **plus a checkmark** and a screen-reader "Selected". Never color alone, never an amber fill. Code: `SELECTED_RING` / `SELECTED_RING_WHEN_CHECKED` in `src/lib/selectedLook.ts`.
- **Hover on anything clickable (Lance, Dec 14):** the Sample routes tabs' lift: rises 2 px with a soft shadow plus a faint tint (`HOVER_LIFT`), a cards-with-a-link version (`lift-within`) on Browse. Reduce Motion: the shadow only.
- **No nested interactive controls inside a card.** (Today's program card holds a link and a Compare checkbox: see the plan.)
- **One-of-many questions:** large radio-style cards (at least 48 px tall, whole card is the target). Switches only for true on/off.
- **Inputs:** 48 px tall, 3:1 edge, visible label above (never placeholder-only), error text under the field with an icon.
- **Status messages:** `role="status"` or `role="alert"`, with an icon and words.

## 5. Focus and keyboard

One global rule: `:focus-visible { outline: 3px solid var(--focus); outline-offset: 2px; }`, and the 18 `ring-ring/50` uses are removed. **Dec 14 (Lance): `--focus` is the selected teal**, at least 3:1 everywhere it can sit: light 4.85 page, 5.30 card, 4.52 muted (the midnight top bar and sidebar carry the dark tokens, so they get the dark teal); dark 8.11 page, 6.37 card, 7.32 muted. Everything reachable by keyboard in a logical order. The mobile menu and the dialogs keep their Tab trap and Escape handling.

## 6. Navigation

- **Desktop:** compact left sidebar (today's). Active item = amber cushion with a dark icon and label.
- **Mobile:** a persistent **bottom nav** with five items (Lance, Dec 6): Explore, Compare, Routes, Ask Ari, **More**. More opens a sheet with Build my stack, About, and Admin (authorized users only). Active = amber cushion, dark icon + label (the label is always shown, never icon-only); More is active on those pages. It replaces the "Menu" slide-over. Items are 48 px tall. The desktop sidebar keeps its own labels (Browse, Compare, Ask Ari, Build my stack, Sample routes, About; U43 moved Ask Ari right under Compare).
- **After a divider (U43, Lance, Dec 8):** What's next and Meet the creator come last in both the sidebar and More, after Admin for admins. Each is highlighted on its own page, and More is active there too. About keeps its own links to both.
- **Sample data label (U43, Lance, Dec 8):** "Sample data, not real opportunities." lives once in the app header on every app page, never on the page itself. It is bold plain text, centered in the header from md up, and on phones a slim full-width strip (`--muted`) under the logo row. It is never a box and never dismissible. The landing page keeps its own labels.
- **Admin** is separate and shown only to authorized users (display only; the server re-checks the role).
- Landing keeps its own header and stays dark.
- The sidebar and bottom nav are both `<nav aria-label="Main">`, one visible at a time (`hidden md:flex` / `md:hidden`), so a role query for "Main" finds exactly one.

## 7. Motion (supersedes `motion.md` where they differ; Lance approves the update)

Respect `prefers-reduced-motion` always. No loops, no parallax, no bouncing, no flashing, **no animated money counters** (the number is in the HTML from the start).

| # | Where | Duration | Today |
|---|---|---|---|
| 1 | Landing route animation | 900 to 1,200 ms, once | hero 800 ms max |
| 2 | Button hover / press | 100 to 160 ms | 150 ms (fits) |
| 3 | Page transitions | 180 to 220 ms, **max 6 px** movement | 250 ms, 8 px |
| 4 | Path Builder chart reveal | 400 to 600 ms | 400 to 800 ms plus 300 ms stagger per path |
| 5 | Ari status changes | 150 to 250 ms | none specified |

Transform and opacity only. `motion.md` rule 5 (count-up is allowed as a visual) and rule 6 (the landing hero may loop gently) conflict with the brief and change. `src/lib/motion.ts` constants change to match. Under Reduce Motion: fade only, or instant.

## 8. Ari

Clearly labeled as an AI explainer, not a human case manager. "Ari explains trade-offs. The user makes the decision." The free-text note is collapsed by default. The existing guardrails do not change. **Privacy copy must match the code** (Section 9). The three tap questions become large radio cards (one question at a time is post-demo).

## 9. What the code does with Ari input (checked Dec 6; the UI may claim no more than this)

- **"Your situation" note:** read in the server action (`src/app/compare/actions.ts`), trimmed and capped, and placed in the request to the model **only when the visitor is signed in and under the daily limit**. It is **never written to our database and never logged by our code** (a comment in `askAri.ts` says the reason-code log never includes the note). Signed-out visitors: the note is not used at all (template answer, no model call).
- **Tap answers:** sent to the model as short fixed phrases (signed-in, under limit only). The raw values are used for the template fallback. **Not stored, not logged.** They are not in the URL.
- **What we store:** one row per signed-in ask: Clerk user id, source (`ari` / `backup` / `quick`) and a timestamp, to count the daily limit. Signed-out asks leave no row. No answer text, no note, no program picks.
- **What we log:** `[ari] backup answer: <reason code>` and `[ari] auth_failed`. No user text.
- **Third party:** when it is live, the note, the answers and the computed comparison facts go to **Anthropic's API** to write the answer. Anthropic's own retention terms apply and we have not verified or configured them. We cannot truthfully say "nothing leaves this site" or "no one else sees it".
- **Safe wording today:** "We don't save your note or your answers." (true for our database and logs) and "When you ask Ari while signed in, your note and answers are sent to Anthropic to write the reply." Do not claim "private", "anonymous" or "deleted after".
- Today's field hint says "Not saved. Leave out names and case details." That is accurate and should stay.

## 10. Locked decisions (Lance, Dec 6)

- Schedule: new features stop **Thu Dec 10**; facelift continues to a hard stop **Sun Dec 13**; freeze for the **Mon Dec 14** dry run.
- Phase 1 foundation runs in **one lane, alone, on Tue Dec 8**. After that, page facelifts split by lane: **A** = Landing + About; **B** = Compare + Path Builder + Build my stack; **C** = Programs + Routes + mobile bottom nav.
- Landing stays dark (cinematic); the app stays light for the demo. The dark-mode toggle comes after Demo Day.
- After Demo Day (not planned now): manual dark/light toggle, Path Builder time horizons, Admin redesign, wordmark/logo, search and filters, compare tray, Ari one question at a time.
- **Sample routes = Option A** (see PROGRESS.md, U21): one road at a time (tabs), three key-moment pins on the chart, big totals, the month-by-month list folded behind "See it month by month", and a small totals strip comparing all three. Renames: Stipend chaser → **Short-term income**, Slow and steady → **Steady training**, Smart stacker → **Combined pathway**. Route data and numbers unchanged.
- Docs: two files (this one and `PROGRESS.md`). Approved mockups and screenshots go in `docs/design/references/`.
- Existing rules apply: tests first for logic; never weaken a failing test; test or selector changes only with Lance's OK and a logged reason; never touch `src/lib/projection/**`, `src/lib/ari/**` logic, `compare/actions.ts`, `prisma`, or auth.

## 11. Open items for Lance

1. Teal Light `#1FB5A7`, Teal Fill `#00A496` and the error pair (`#B3261E` / `#FF8A80`) are my proposals, since the brief's palette leaves them out.
2. Mobile bottom nav has four items; where does About go on a phone?
3. Atkinson Hyperlegible → Inter/Manrope: OK after a phone check?
4. Program card: the Compare checkbox lives inside a clickable card today. The brief says no nested controls. Keep the checkbox as a separate control beside the card, or change the pattern?
5. Update `docs/scope.md` for the three route renames, and `motion.md` for the new durations (Lance's OK for both).

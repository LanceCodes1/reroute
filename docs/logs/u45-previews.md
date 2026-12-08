# U45: Flyer Drop and My Route previews

Branch `a-u45-previews`, from `a-u43-frame` (PR #69). No database, sign-in, AI or new packages. Both pages are static (○ in the build).

## What's built
- **/whats-next/flyer-drop:**
  - The banner, then the plain line "Paste a flyer. AI drafts the listing. A navigator checks it before anyone sees it."
  - One side: a made-up flyer tagged "Sample data: a made-up flyer".
  - The other side: the Add Program fields, using ProgramForm's own labels (a test keeps them in step). Length, pay and conditions are "Blank: the flyer doesn't say."
  - Every filled value is copied word for word from the flyer, and a test checks this.
  - Says it's "an example typed in for this preview, not made by AI".
  - Says a new program shows "Not enough reports yet".
  - Add Program has no date field. "How long it lasts" is the nearest, and it is blank.
- **/whats-next/my-route:** the plain line, then "Two example routes, built from today's sample programs. Nothing here was saved by you."
  - One saved comparison (the demo trio) and one saved stack (CashOut Crew and Peer Support Specialist Scholarship). Names and pay come from the sample programs through formatPay. There are no outcome numbers.
  - The comparison's **View** really opens that comparison.
  - The stack's View and both Deletes are off, because /stack can't take a saved pick yet.
- **Both pages:**
  - At the top, a bold banner (`role="note"`) in a neutral strip with a dark edge: "Preview: coming soon. This page doesn't save or send anything yet."
  - Buttons that don't work yet are flat and dashed, are truly `disabled`, and say "Not working yet" next to them, linked by `aria-describedby`.
  - No form.
- **What's next:**
  - Flyer Drop's card links to its preview and has the new sentence.
  - My Route gets a card with a link.
  - Reroute Inside and Route sharing are unchanged.
- **Components to wire up later:**
  - `FlyerDropPreview` takes `{ flyer, rows }`; `MyRoutePreview` takes `routes`.
  - `PreviewParts` holds the banner, the off button and the back link.
  - `lib/previews.ts` holds `draftRows` and `savedRouteView`.

## Tests (written first, seen failing)
- New `previews.test.ts` (20 tests): exact words; the banner is first, bold and a note; every button is disabled with a reason; no form, and nothing that can be typed in; no %, "got a job" or "best".
  - Flyer: draft labels match ProgramForm, blanks are in words, filled values come from the flyer, and the draft passes `validateProgramInput` with the form's default pay ("Not specified").
  - My Route: the routes use active sample programs, pay equals formatPay, only the comparison's View is live, and a missing or retired program is left out.
- New `e2e/u45-previews.spec.ts`:
  - At 390 and 1280: the banner is above the h1, the buttons are disabled with an accessible reason, there's no sideways scroll, and What's next or More is highlighted.
  - On My Route, the stack's View is off and the comparison's View opens /compare.
  - The What's next card links go to both pages.

## Existing tests changed (Lance's OK)
- `whatsNextView.test.ts` (approved in the task): 4 Coming next cards, Flyer Drop's new sentence, and the preview links counted alongside Explore programs. Still no `<button>`.
- `e2e/whats-next.spec.ts:41` (approved Dec 8, when asked): "Coming soon" tags 3 → 4, for the My Route card.

## Fresh reviewer: no high
- **Medium, fixed:**
  - The banner used the amber action color, so it could read as a button. It's now a neutral strip with a dark edge.
  - The saved routes come from sample data, while View opens the live comparison. The page now says the routes are examples built from sample programs. It stays database-free, as asked.
- **Low, fixed:**
  - The flyer body is no longer cut by line.
  - "Not enough reports yet" now uses the app's own wording.
  - The retired-program test builds its own retired program.
  - The e2e check for the stack's View is scoped to the stack card.
- **Low, not changed:** a disabled button can't be reached with Tab. The reason is visible on screen, and screen readers read it in browse mode.

## Checks
- tsc and lint clean. vitest: 1714 passed. Build OK, and both pages are static.
- Full local e2e: 185 passed, 1 skipped, 1 failed. The failure is `ari-signed-in` "smoke user over today's limit": the local Ari daily limit after today's runs, the one failure Lance accepts.
- Screenshots at 390 and 1280: `docs/design/references/u45/`.
